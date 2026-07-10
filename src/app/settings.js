import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Modal,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function SettingsScreen() {
  const router = useRouter();

  // Preferências e Perfil
  const [notificacoes, setNotificacoes] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [nome, setNome] = useState("");
  const [areaVendas, setAreaVendas] = useState("");
  const [diasCiclo, setDiasCiclo] = useState("30");

  // Listas do Banco
  const [metas, setMetas] = useState([]);
  const [produtos, setProdutos] = useState([]);

  // Modais de Inclusão - Metas
  const [modalMetaVisivel, setModalMetaVisivel] = useState(false);
  const [novaMetaNome, setNovaMetaNome] = useState("");
  const [novaMetaQtd, setNovaMetaQtd] = useState("");

  // Modais de Inclusão - Produtos
  const [modalProdutoVisivel, setModalProdutoVisivel] = useState(false);
  const [novoProdutoNome, setNovoProdutoNome] = useState("");
  const [valorBase, setValorBase] = useState(""); // NOVO CAMPO: Preço do Produto
  const [contaParaMeta, setContaParaMeta] = useState(true);

  useEffect(() => {
    carregarDadosConfig();
  }, []);

  const carregarDadosConfig = async () => {
    try {
      const perfil = await db.getAllAsync(
        "SELECT * FROM configuracoes LIMIT 1",
      );
      if (perfil.length > 0) {
        setNome(perfil[0].nome_usuario || "");
        setAreaVendas(perfil[0].nicho_mercado || "");
        setDiasCiclo(
          perfil[0].dias_ciclo ? perfil[0].dias_ciclo.toString() : "30",
        );
        setNotificacoes(perfil[0].notificacoes === 1);
        setDarkMode(perfil[0].dark_mode === 1);
      }

      const todasMetas = await db.getAllAsync(
        "SELECT * FROM metas WHERE is_active = 1",
      );
      setMetas(todasMetas);

      const todosProdutos = await db.getAllAsync("SELECT * FROM produtos");
      setProdutos(todosProdutos);
    } catch (error) {
      console.error("Erro ao carregar configurações: ", error);
    }
  };

  const salvarPerfilGeral = async () => {
    try {
      // CORREÇÃO: Usando UPDATE para não apagar a coluna 'motor_financeiro' acidentalmente!
      await db.runAsync(
        "UPDATE configuracoes SET nome_usuario = ?, nicho_mercado = ?, notificacoes = ?, dark_mode = ?, dias_ciclo = ? WHERE id = 1",
        [
          nome,
          areaVendas,
          notificacoes ? 1 : 0,
          darkMode ? 1 : 0,
          parseInt(diasCiclo) || 30,
        ],
      );
      Alert.alert("Sucesso", "Perfil e ciclo atualizados!");
    } catch (error) {
      console.error(error);
    }
  };

  const salvarNovaMeta = async () => {
    if (!novaMetaNome || !novaMetaQtd) {
      Alert.alert("Atenção", "Preencha o nome e a meta de quantidade.");
      return;
    }
    try {
      await db.runAsync(
        "INSERT INTO metas (nome_meta, vendas_requeridas) VALUES (?, ?)",
        [novaMetaNome, parseInt(novaMetaQtd)],
      );
      setModalMetaVisivel(false);
      setNovaMetaNome("");
      setNovaMetaQtd("");
      carregarDadosConfig();
    } catch (error) {
      console.error(error);
    }
  };

  const excluirMeta = async (id) => {
    await db.runAsync("DELETE FROM metas WHERE id = ?", [id]);
    carregarDadosConfig();
  };

  const salvarNovoProduto = async () => {
    if (!novoProdutoNome) {
      Alert.alert("Atenção", "O nome do produto é obrigatório.");
      return;
    }
    try {
      const ePrimeiro = produtos.length === 0 ? 1 : 0;
      await db.runAsync(
        `INSERT INTO produtos (nome_produto, valor_base, is_main, conta_para_meta) VALUES (?, ?, ?, ?)`,
        [
          novoProdutoNome,
          parseFloat(valorBase.replace(",", ".")) || 0,
          ePrimeiro,
          contaParaMeta ? 1 : 0,
        ],
      );
      setModalProdutoVisivel(false);
      setNovoProdutoNome("");
      setValorBase("");
      setContaParaMeta(true);
      carregarDadosConfig();
    } catch (error) {
      console.error(error);
    }
  };

  const definirProdutoPrincipal = async (id) => {
    try {
      await db.runAsync("UPDATE produtos SET is_main = 0");
      await db.runAsync("UPDATE produtos SET is_main = 1 WHERE id = ?", [id]);
      carregarDadosConfig();
    } catch (error) {
      console.error(error);
    }
  };

  const excluirProduto = async (id) => {
    await db.runAsync("DELETE FROM produtos WHERE id = ?", [id]);
    carregarDadosConfig();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Configuração do Sistema</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* IDENTIDADE E PERFIL */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="account-circle-outline"
              size={18}
              color="#0EA5E9"
            />
            <Text style={styles.sectionTitle}>Identidade e Perfil</Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Nome para o Dashboard</Text>
            <TextInput
              style={styles.input}
              value={nome}
              onChangeText={setNome}
              placeholder="Ex: Lucas Andia"
              placeholderTextColor="#475569"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Segmento / Cargo</Text>
            <TextInput
              style={styles.input}
              value={areaVendas}
              onChangeText={setAreaVendas}
              placeholder="Ex: Consultor Sênior"
              placeholderTextColor="#475569"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              Dias de trabalho (Ciclo para resetar)
            </Text>
            <TextInput
              style={styles.input}
              value={diasCiclo}
              onChangeText={setDiasCiclo}
              keyboardType="numeric"
              placeholder="Ex: 30"
              placeholderTextColor="#475569"
            />
          </View>

          <TouchableOpacity
            style={styles.innerSaveBtn}
            onPress={salvarPerfilGeral}
          >
            <Text style={styles.innerSaveBtnText}>Atualizar Perfil</Text>
          </TouchableOpacity>
        </View>

        {/* GESTÃO DE METAS */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="target" size={18} color="#F59E0B" />
            <Text style={styles.sectionTitle}>Desafios & Metas</Text>
          </View>

          {metas.map((meta) => (
            <View key={meta.id} style={styles.listItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemMainText}>{meta.nome_meta}</Text>
                <Text style={styles.itemSubText}>
                  Alvo: {meta.vendas_requeridas} vendas acumuladas
                </Text>
              </View>
              <TouchableOpacity onPress={() => excluirMeta(meta.id)}>
                <Feather name="trash-2" size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalMetaVisivel(true)}
          >
            <Ionicons name="add" size={18} color="#10B981" />
            <Text style={styles.addButtonText}>Configurar Nova Meta</Text>
          </TouchableOpacity>
        </View>

        {/* CATÁLOGO DE PRODUTOS */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="package-variant-closed"
              size={18}
              color="#10B981"
            />
            <Text style={styles.sectionTitle}>Catálogo de Produtos</Text>
          </View>

          <Text
            style={{
              color: "#94A3B8",
              fontSize: 12,
              marginBottom: 12,
              fontStyle: "italic",
            }}
          >
            O preço cadastrado aqui alimenta automaticamente o seu Faturamento
            na área Financeira.
          </Text>

          {produtos.map((prod) => (
            <View
              key={prod.id}
              style={[
                styles.listItem,
                prod.is_main === 1 && styles.listItemMainProduct,
              ]}
            >
              <TouchableOpacity
                style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                onPress={() => definirProdutoPrincipal(prod.id)}
              >
                <Ionicons
                  name={
                    prod.is_main === 1 ? "radio-button-on" : "radio-button-off"
                  }
                  size={18}
                  color={prod.is_main === 1 ? "#10B981" : "#64748B"}
                  style={{ marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemMainText}>{prod.nome_produto}</Text>
                  <Text
                    style={[
                      styles.itemSubText,
                      { color: "#0EA5E9", fontWeight: "500" },
                    ]}
                  >
                    Preço: R${" "}
                    {(prod.valor_base || 0).toFixed(2).replace(".", ",")}
                  </Text>

                  {prod.is_main === 1 && (
                    <Text style={styles.featuredBadgeText}>
                      Estrela do Dashboard
                    </Text>
                  )}
                  {prod.conta_para_meta === 0 && (
                    <Text
                      style={[styles.featuredBadgeText, { color: "#F59E0B" }]}
                    >
                      Não conta na Meta
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => excluirProduto(prod.id)}>
                <Feather name="trash-2" size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalProdutoVisivel(true)}
          >
            <Ionicons name="add" size={18} color="#10B981" />
            <Text style={styles.addButtonText}>Cadastrar Novo Produto</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* MODAL METAS */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalMetaVisivel}
        onRequestClose={() => setModalMetaVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nova Meta</Text>
            <Text style={styles.modalLabel}>Título do Objetivo</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ex: Desafio do Mês"
              placeholderTextColor="#475569"
              value={novaMetaNome}
              onChangeText={setNovaMetaNome}
            />
            <Text style={styles.modalLabel}>Quantidade de Vendas Exigidas</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ex: 15"
              placeholderTextColor="#475569"
              keyboardType="numeric"
              value={novaMetaQtd}
              onChangeText={setNovaMetaQtd}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalMetaVisivel(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={salvarNovaMeta}
              >
                <Text style={styles.modalSaveBtnText}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL PRODUTOS */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalProdutoVisivel}
        onRequestClose={() => setModalProdutoVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ width: "100%" }}
          >
            <View style={[styles.modalContent, { maxHeight: "90%" }]}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.modalTitle}>Novo Produto Base</Text>

                <Text style={styles.modalLabel}>Nome do Produto / Plano</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Ex: Plano Anual"
                  placeholderTextColor="#475569"
                  value={novoProdutoNome}
                  onChangeText={setNovoProdutoNome}
                />

                {/* NOVO CAMPO DE PREÇO */}
                <Text style={styles.modalLabel}>Preço de Venda (R$)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Ex: 120.00"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  value={valorBase}
                  onChangeText={setValorBase}
                />

                <View
                  style={[
                    styles.switchRow,
                    { marginTop: 20, marginBottom: 16 },
                  ]}
                >
                  <Text style={[styles.modalLabel, { marginTop: 0 }]}>
                    Contabiliza para a Meta de Vendas?
                  </Text>
                  <Switch
                    value={contaParaMeta}
                    onValueChange={setContaParaMeta}
                    trackColor={{ false: "#334155", true: "#10B981" }}
                  />
                </View>

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => setModalProdutoVisivel(false)}
                  >
                    <Text style={styles.modalCancelBtnText}>Voltar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalSaveBtn}
                    onPress={salvarNovoProduto}
                  >
                    <Text style={styles.modalSaveBtnText}>Adicionar</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F172A" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  backButton: { padding: 8, backgroundColor: "#1E293B", borderRadius: 12 },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#F8FAFC" },
  scrollContainer: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },

  inputGroup: { marginBottom: 14 },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#F8FAFC",
    fontSize: 14,
  },

  innerSaveBtn: {
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.3)",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  innerSaveBtnText: { color: "#0EA5E9", fontWeight: "600", fontSize: 13 },

  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  listItemMainProduct: {
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderWidth: 1,
  },
  itemMainText: { color: "#F8FAFC", fontSize: 14, fontWeight: "600" },
  itemSubText: { color: "#94A3B8", fontSize: 12, marginTop: 4 },
  featuredBadgeText: {
    color: "#10B981",
    fontSize: 11,
    fontWeight: "500",
    marginTop: 4,
  },

  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    marginTop: 4,
  },
  addButtonText: {
    color: "#10B981",
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 6,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  modalLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 12,
  },
  modalInput: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#F8FAFC",
    fontSize: 14,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginRight: 12,
  },
  modalCancelBtnText: { color: "#94A3B8", fontWeight: "600" },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: "#10B981",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  modalSaveBtnText: { color: "#0F172A", fontWeight: "700" },
});
