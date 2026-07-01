import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Alert,
} from "react-native";
import {
  Ionicons,
  FontAwesome5,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";

// Conexão com o banco de dados
const db = SQLite.openDatabaseSync("elitesales.db");

export default function ProspectsScreen() {
  const router = useRouter();

  // Estados
  const [leadsSalvos, setLeadsSalvos] = useState([]); // Dados que vêm do SQLite
  const [novosLeads, setNovosLeads] = useState([]); // Formulários em branco na tela
  const [filtroAtivo, setFiltroAtivo] = useState("Todos"); // 'Todos', 'Quente', 'Morno', 'Frio'

  // Carrega os leads do banco ao abrir a tela
  useEffect(() => {
    carregarLeads();
  }, []);

  const carregarLeads = async () => {
    try {
      // Busca todos os leads ordenados do mais recente para o mais antigo
      const todosLeads = await db.getAllAsync(
        "SELECT * FROM leads ORDER BY id DESC",
      );
      setLeadsSalvos(todosLeads);
    } catch (error) {
      console.error("Erro ao buscar leads: ", error);
    }
  };

  // --- LÓGICA DE CRIAÇÃO (UI) ---
  const adicionarFormularioVazio = () => {
    const novoLead = {
      id_temp: Date.now(),
      nome: "",
      telefone: "",
      produto_interesse: "",
      status_termometro: "Morno",
      observacoes: "",
    };
    setNovosLeads([novoLead, ...novosLeads]);
  };

  const cancelarNovoLead = (id_temp) => {
    setNovosLeads(novosLeads.filter((lead) => lead.id_temp !== id_temp));
  };

  const atualizarCampoNovoLead = (id_temp, campo, valor) => {
    setNovosLeads(
      novosLeads.map((lead) =>
        lead.id_temp === id_temp ? { ...lead, [campo]: valor } : lead,
      ),
    );
  };

  // --- LÓGICA DE BANCO DE DADOS (SQLITE) ---
  const salvarLeadNoBanco = async (lead) => {
    // Validação de campos obrigatórios
    if (!lead.nome || !lead.telefone || !lead.produto_interesse) {
      Alert.alert(
        "Atenção",
        "Por favor, preencha o Nome, WhatsApp e o Produto de Interesse para salvar o lead.",
      );
      return;
    }

    try {
      // Insere no banco de dados
      await db.runAsync(
        "INSERT INTO leads (nome, telefone, produto_id, status_termometro, observacoes) VALUES (?, ?, ?, ?, ?)",
        [
          lead.nome,
          lead.telefone,
          null,
          lead.status_termometro,
          `Produto de interesse: ${lead.produto_interesse} | ${lead.observacoes}`,
        ],
        // Nota: Agrupamos o produto na observação temporariamente até termos a tabela de produtos conectada
      );

      Alert.alert("Sucesso", "Lead salvo na sua carteira!");
      cancelarNovoLead(lead.id_temp); // Remove o formulário da tela
      carregarLeads(); // Atualiza a lista com o dado real do banco
    } catch (error) {
      Alert.alert("Erro", "Não foi possível salvar o lead.");
      console.error(error);
    }
  };

  const deletarLeadDoBanco = async (id) => {
    Alert.alert(
      "Excluir Lead",
      "Tem certeza que deseja apagar este contato permanentemente?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              await db.runAsync("DELETE FROM leads WHERE id = ?", [id]);
              carregarLeads(); // Atualiza a lista após deletar
            } catch (error) {
              console.error("Erro ao deletar: ", error);
            }
          },
        },
      ],
    );
  };

  // --- LÓGICA DO WHATSAPP ---
  const abrirWhatsApp = (telefone, nome) => {
    if (!telefone) return;
    const numeroLimpo = telefone.replace(/\D/g, "");
    const primeiroNome = nome ? nome.split(" ")[0] : "tudo bem";
    const mensagem = `Olá ${primeiroNome}! Aqui é o consultor da EliteSales, podemos conversar?`;
    const url = `whatsapp://send?phone=55${numeroLimpo}&text=${mensagem}`;

    Linking.canOpenURL(url).then((supported) => {
      if (supported) Linking.openURL(url);
      else
        Alert.alert("Erro", "WhatsApp não está instalado neste dispositivo.");
    });
  };

  // Aplica o filtro na lista de leads salvos
  const leadsFiltrados = leadsSalvos.filter(
    (lead) => filtroAtivo === "Todos" || lead.status_termometro === filtroAtivo,
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Gestão de Leads</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* FILTROS DE TERMÔMETRO */}
        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {["Todos", "Quente", "Morno", "Frio"].map((filtro) => (
              <TouchableOpacity
                key={filtro}
                style={[
                  styles.filterBtn,
                  filtroAtivo === filtro && styles.filterBtnActive,
                ]}
                onPress={() => setFiltroAtivo(filtro)}
              >
                <Text
                  style={[
                    styles.filterBtnText,
                    filtroAtivo === filtro && styles.filterBtnTextActive,
                  ]}
                >
                  {filtro === "Quente" ? "🔥 " : filtro === "Frio" ? "❄️ " : ""}
                  {filtro}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={styles.addLeadButton}
            onPress={adicionarFormularioVazio}
          >
            <Ionicons name="add-circle-outline" size={20} color="#10B981" />
            <Text style={styles.addLeadButtonText}>Novo Prospect</Text>
          </TouchableOpacity>

          {/* LISTA 1: NOVOS LEADS (Formulários sendo preenchidos) */}
          {novosLeads.map((lead) => (
            <View key={lead.id_temp} style={[styles.card, styles.cardEdicao]}>
              <View style={styles.cardHeader}>
                <View style={styles.badgeTop}>
                  <Text style={styles.badgeTopText}>Criando Novo Lead...</Text>
                </View>
                <TouchableOpacity
                  onPress={() => cancelarNovoLead(lead.id_temp)}
                >
                  <Ionicons name="close" size={24} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <View style={styles.row}>
                <View
                  style={[styles.inputGroup, { flex: 1.2, marginRight: 10 }]}
                >
                  <Text style={styles.inputLabel}>Nome *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: João Silva"
                    placeholderTextColor="#475569"
                    value={lead.nome}
                    onChangeText={(texto) =>
                      atualizarCampoNovoLead(lead.id_temp, "nome", texto)
                    }
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>WhatsApp *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="(11) 9999-9999"
                    placeholderTextColor="#475569"
                    keyboardType="phone-pad"
                    value={lead.telefone}
                    onChangeText={(texto) =>
                      atualizarCampoNovoLead(lead.id_temp, "telefone", texto)
                    }
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Produto de Interesse *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Plano Ouro"
                  placeholderTextColor="#475569"
                  value={lead.produto_interesse}
                  onChangeText={(texto) =>
                    atualizarCampoNovoLead(
                      lead.id_temp,
                      "produto_interesse",
                      texto,
                    )
                  }
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Termômetro de Venda</Text>
                <View style={styles.interestRow}>
                  <TouchableOpacity
                    style={[
                      styles.interestBtn,
                      lead.status_termometro === "Frio" &&
                        styles.interestBtnActiveFrio,
                    ]}
                    onPress={() =>
                      atualizarCampoNovoLead(
                        lead.id_temp,
                        "status_termometro",
                        "Frio",
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.interestText,
                        lead.status_termometro === "Frio" &&
                          styles.interestTextActiveFrio,
                      ]}
                    >
                      Frio
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.interestBtn,
                      lead.status_termometro === "Morno" &&
                        styles.interestBtnActiveMorno,
                    ]}
                    onPress={() =>
                      atualizarCampoNovoLead(
                        lead.id_temp,
                        "status_termometro",
                        "Morno",
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.interestText,
                        lead.status_termometro === "Morno" &&
                          styles.interestTextActiveMorno,
                      ]}
                    >
                      Morno
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.interestBtn,
                      lead.status_termometro === "Quente" &&
                        styles.interestBtnActiveQuente,
                    ]}
                    onPress={() =>
                      atualizarCampoNovoLead(
                        lead.id_temp,
                        "status_termometro",
                        "Quente",
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.interestText,
                        lead.status_termometro === "Quente" &&
                          styles.interestTextActiveQuente,
                      ]}
                    >
                      Quente
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={() => salvarLeadNoBanco(lead)}
                >
                  <Ionicons
                    name="save"
                    size={16}
                    color="#10B981"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.saveButtonText, { color: "#10B981" }]}>
                    Salvar no Banco
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* LISTA 2: LEADS SALVOS DO BANCO DE DADOS */}
          {leadsFiltrados.length === 0 && novosLeads.length === 0 && (
            <Text style={styles.emptyText}>
              Nenhum lead encontrado para este filtro.
            </Text>
          )}

          {leadsFiltrados.map((lead) => (
            <View key={lead.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View
                  style={[
                    styles.badgeTop,
                    lead.status_termometro === "Quente"
                      ? { backgroundColor: "rgba(239, 68, 68, 0.15)" }
                      : lead.status_termometro === "Frio"
                        ? { backgroundColor: "rgba(56, 189, 248, 0.15)" }
                        : {},
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeTopText,
                      lead.status_termometro === "Quente"
                        ? { color: "#EF4444" }
                        : lead.status_termometro === "Frio"
                          ? { color: "#38BDF8" }
                          : {},
                    ]}
                  >
                    {lead.status_termometro === "Quente"
                      ? "🔥 Quente"
                      : lead.status_termometro === "Frio"
                        ? "❄️ Frio"
                        : "Morno"}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => deletarLeadDoBanco(lead.id)}>
                  <Ionicons name="trash-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>

              <View style={styles.infoRow}>
                <View>
                  <Text style={styles.leadName}>{lead.nome}</Text>
                  <Text style={styles.leadPhone}>{lead.telefone}</Text>
                </View>
                <TouchableOpacity
                  style={styles.whatsappButton}
                  onPress={() => abrirWhatsApp(lead.telefone, lead.nome)}
                >
                  <FontAwesome5 name="whatsapp" size={20} color="#FFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />
              <Text style={styles.leadNotes}>
                {lead.observacoes || "Sem observações registradas."}
              </Text>
            </View>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#F8FAFC" },

  // Estilos de Filtro
  filterContainer: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#1E293B",
    marginRight: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  filterBtnActive: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "#10B981",
  },
  filterBtnText: { color: "#94A3B8", fontSize: 13, fontWeight: "600" },
  filterBtnTextActive: { color: "#10B981" },

  scrollContainer: { padding: 16, paddingBottom: 40 },
  addLeadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 20,
  },
  addLeadButtonText: {
    color: "#10B981",
    fontWeight: "600",
    marginLeft: 8,
    fontSize: 14,
  },

  card: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  cardEdicao: {
    borderColor: "rgba(14, 165, 233, 0.3)",
    backgroundColor: "#172033",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  badgeTop: {
    backgroundColor: "rgba(250, 204, 21, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeTopText: {
    color: "#FACC15",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },

  row: { flexDirection: "row", justifyContent: "space-between" },
  inputGroup: { marginBottom: 14 },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 6,
    marginLeft: 2,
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

  interestRow: { flexDirection: "row", justifyContent: "space-between" },
  interestBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 8,
    marginHorizontal: 2,
  },
  interestText: { color: "#64748B", fontSize: 12, fontWeight: "600" },
  interestBtnActiveFrio: {
    backgroundColor: "rgba(56, 189, 248, 0.1)",
    borderColor: "#38BDF8",
  },
  interestTextActiveFrio: { color: "#38BDF8" },
  interestBtnActiveMorno: {
    backgroundColor: "rgba(250, 204, 21, 0.1)",
    borderColor: "#FACC15",
  },
  interestTextActiveMorno: { color: "#FACC15" },
  interestBtnActiveQuente: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "#EF4444",
  },
  interestTextActiveQuente: { color: "#EF4444" },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  saveButton: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: { fontWeight: "600", fontSize: 13 },

  // Estilos do Lead Salvo
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  leadName: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  leadPhone: { color: "#94A3B8", fontSize: 14 },
  whatsappButton: {
    backgroundColor: "#25D366",
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    marginVertical: 12,
  },
  leadNotes: { color: "#94A3B8", fontSize: 13, fontStyle: "italic" },
  emptyText: {
    color: "#64748B",
    textAlign: "center",
    marginTop: 20,
    fontSize: 14,
  },
});
