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
  StatusBar,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function SettingsScreen() {
  const router = useRouter();

  // Preferências e Perfil
  const [nome, setNome] = useState("");
  const [areaVendas, setAreaVendas] = useState("");
  const [cicloVendas, setCicloVendas] = useState(30);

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
  const [valorBase, setValorBase] = useState("");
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
        setCicloVendas(perfil[0].dias_ciclo || 30);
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

  const salvarConfiguracoesGerais = async () => {
    try {
      const hoje = new Date().toISOString().split("T")[0];
      await db.runAsync(
        "UPDATE configuracoes SET nome_usuario = ?, nicho_mercado = ?, dias_ciclo = ?, data_inicio_ciclo = ? WHERE id = 1",
        [nome, areaVendas, cicloVendas, hoje],
      );
      Alert.alert(
        "Sucesso",
        "As suas configurações foram salvas e a data do ciclo atualizada!",
      );
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível salvar as configurações.");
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
        <Text style={styles.headerTitle}>Configurações</Text>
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
            <Text style={styles.inputLabel}>Ciclo de Fechamento de Vendas</Text>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={[
                  styles.chipOpcao,
                  cicloVendas === 7 && styles.chipOpcaoAtivo,
                ]}
                onPress={() => setCicloVendas(7)}
              >
                <Text
                  style={[
                    styles.chipOpcaoTexto,
                    cicloVendas === 7 && styles.chipOpcaoTextoAtivo,
                  ]}
                >
                  Semanal
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.chipOpcao,
                  cicloVendas === 30 && styles.chipOpcaoAtivo,
                ]}
                onPress={() => setCicloVendas(30)}
              >
                <Text
                  style={[
                    styles.chipOpcaoTexto,
                    cicloVendas === 30 && styles.chipOpcaoTextoAtivo,
                  ]}
                >
                  Mensal
                </Text>
              </TouchableOpacity>
            </View>
            <Text
              style={{
                color: "#64748B",
                fontSize: 11,
                marginTop: 8,
                fontStyle: "italic",
                lineHeight: 16,
              }}
            >
              Nota: Alterar e guardar o ciclo reiniciará a sua data base para o
              dia de hoje, mas o seu XP e histórico de troféus permanecerão
              intactos.
            </Text>
          </View>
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
              <TouchableOpacity
                onPress={() => excluirMeta(meta.id)}
                style={{ padding: 4 }}
              >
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
              <TouchableOpacity
                onPress={() => excluirProduto(prod.id)}
                style={{ padding: 4 }}
              >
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

        <TouchableOpacity
          style={styles.globalSaveBtn}
          onPress={salvarConfiguracoesGerais}
        >
          <Ionicons
            name="checkmark-done-circle"
            size={20}
            color="#0F172A"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.globalSaveBtnText}>
            Salvar Todas as Configurações
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ======================================= */}
      {/* MODAL METAS (CENTRALIZADO, NOVA ESTRUTURA) */}
      {/* ======================================= */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalMetaVisivel}
        onRequestClose={() => setModalMetaVisivel(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlayCenter}
          activeOpacity={1}
          onPressOut={() => setModalMetaVisivel(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ width: "100%", alignItems: "center" }}
          >
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalContentCenter}>
                <Text style={styles.modalTitle}>Nova Meta</Text>

                <Text style={styles.modalLabel}>Título do Objetivo</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Ex: Desafio do Mês"
                  placeholderTextColor="#475569"
                  value={novaMetaNome}
                  onChangeText={setNovaMetaNome}
                />

                <Text style={styles.modalLabel}>
                  Quantidade de Vendas Exigidas
                </Text>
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
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableOpacity>
      </Modal>

      {/* ======================================= */}
      {/* MODAL PRODUTOS (GAVETA, NOVA ESTRUTURA) */}
      {/* ======================================= */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalProdutoVisivel}
        onRequestClose={() => setModalProdutoVisivel(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlayBottom}
          activeOpacity={1}
          onPressOut={() => setModalProdutoVisivel(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ width: "100%" }}
          >
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalContentBottom}>
                <View style={styles.modalDragHandle} />

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.modalTitle}>Novo Produto Base</Text>

                  <Text style={styles.modalLabel}>Nome do Produto / Plano</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ex: Plano Anual"
                    placeholderTextColor="#475569"
                    value={novoProdutoNome}
                    onChangeText={setNovoProdutoNome}
                  />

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
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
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
  scrollContainer: { padding: 16, paddingBottom: 60 },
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

  chipOpcao: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  chipOpcaoAtivo: {
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderColor: "rgba(14, 165, 233, 0.3)",
  },
  chipOpcaoTexto: { color: "#94A3B8", fontSize: 13, fontWeight: "600" },
  chipOpcaoTextoAtivo: { color: "#0EA5E9" },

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

  globalSaveBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  globalSaveBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 15 },

  // --- ESTILOS DOS MODAIS (CORRIGIDOS) ---

  // 1. Fundo Escuro Comum
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalOverlayBottom: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },

  // 2. Conteúdos (O "Cartão" do Modal)
  modalContentCenter: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 20,
  },
  modalContentBottom: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 20,
    maxHeight: Platform.OS === "ios" ? "90%" : "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },

  // 3. UI Interna
  modalDragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "#475569",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 20,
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
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: "#F8FAFC",
    fontSize: 14,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginRight: 12,
  },
  modalCancelBtnText: { color: "#94A3B8", fontWeight: "600" },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: "#10B981",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  modalSaveBtnText: { color: "#0F172A", fontWeight: "700" },
});
