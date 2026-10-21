import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function ProspectsScreen() {
  const router = useRouter();

  const [leads, setLeads] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [filtroStatus, setFiltroStatus] = useState("Todos");

  const [modalVisible, setModalVisible] = useState(false);
  const [nomeLead, setNomeLead] = useState("");
  const [telefoneLead, setTelefoneLead] = useState("");
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);
  const [statusLead, setStatusLead] = useState("Novo");
  const [observacoesLead, setObservacoesLead] = useState("");
  const [cepEndereco, setCepEndereco] = useState("");

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, []),
  );

  const carregarDados = async () => {
    try {
      const prodsRes = await db.getAllAsync("SELECT * FROM produtos");
      setProdutos(prodsRes);
      if (prodsRes.length > 0 && !produtoSelecionado) {
        setProdutoSelecionado(prodsRes[0].id);
      }

      const leadsRes = await db.getAllAsync(`
        SELECT l.*, p.nome_produto 
        FROM leads l 
        LEFT JOIN produtos p ON l.produto_id = p.id 
        ORDER BY l.id DESC
      `);
      setLeads(leadsRes);
    } catch (error) {
      console.error("Erro ao carregar Leads:", error);
    }
  };

  const salvarNovoLead = async () => {
    if (!nomeLead) {
      Alert.alert("Atenção", "O nome do prospecto é obrigatório.");
      return;
    }
    const obsCompleta = cepEndereco
      ? `CEP/Local: ${cepEndereco}\n${observacoesLead}`
      : observacoesLead;

    try {
      await db.runAsync(
        "INSERT INTO leads (nome, telefone, produto_id, status_termometro, observacoes) VALUES (?, ?, ?, ?, ?)",
        [nomeLead, telefoneLead, produtoSelecionado, statusLead, obsCompleta],
      );
      await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
        "leads",
        10,
      ]);

      setModalVisible(false);
      resetarFormulario();
      carregarDados();

      const countRes = await db.getAllAsync(
        "SELECT COUNT(*) as qtd FROM leads",
      );
      if (countRes[0].qtd === 15) {
        const resultConq = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["maquina_leads"],
        );
        if (resultConq.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "conquistas",
            500,
          ]);
          Alert.alert(
            "🏆 Conquista Desbloqueada!",
            'Você registrou 15 Leads e provou ser uma "Máquina de Leads"! (+500 XP)',
          );
          return;
        }
      }

      Alert.alert("Sucesso", "Lead salvo! Você ganhou +10 XP.");
    } catch (error) {
      console.error("Erro ao salvar lead:", error);
    }
  };

  const resetarFormulario = () => {
    setNomeLead("");
    setTelefoneLead("");
    setStatusLead("Novo");
    setObservacoesLead("");
    setCepEndereco("");
  };

  const excluirLead = async (id) => {
    Alert.alert(
      "Confirmar Exclusão",
      "Tem certeza que deseja apagar este Lead?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Apagar",
          style: "destructive",
          onPress: async () => {
            await db.runAsync("DELETE FROM leads WHERE id = ?", [id]);
            carregarDados();
          },
        },
      ],
    );
  };

  const atualizarStatusLead = async (id, novoStatus) => {
    try {
      await db.runAsync("UPDATE leads SET status_termometro = ? WHERE id = ?", [
        novoStatus,
        id,
      ]);
      carregarDados();
    } catch (error) {
      console.error(error);
    }
  };

  const leadsFiltrados =
    filtroStatus === "Todos"
      ? leads
      : leads.filter((l) => l.status_termometro === filtroStatus);

  const getStatusColor = (status) => {
    switch (status) {
      case "Novo":
        return "#0EA5E9";
      case "Em Negociação":
        return "#F59E0B";
      case "Fechado":
        return "#10B981";
      case "Perdido":
        return "#EF4444";
      default:
        return "#94A3B8";
    }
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
        <Text style={styles.headerTitle}>Gestão de Leads</Text>
        <TouchableOpacity
          style={styles.addButtonHeader}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={24} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        >
          {["Todos", "Novo", "Em Negociação", "Fechado", "Perdido"].map(
            (status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filterChip,
                  filtroStatus === status && {
                    backgroundColor: getStatusColor(status),
                    borderColor: getStatusColor(status),
                  },
                ]}
                onPress={() => setFiltroStatus(status)}
              >
                <Text
                  style={[
                    styles.filterText,
                    filtroStatus === status && {
                      color: "#0F172A",
                      fontWeight: "700",
                    },
                  ]}
                >
                  {status}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {leadsFiltrados.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="clipboard-account-outline"
              size={48}
              color="#334155"
            />
            <Text style={styles.emptyStateText}>Nenhum Lead encontrado.</Text>
            <Text style={styles.emptyStateSub}>
              Toque no botão '+' no topo para adicionar seu primeiro prospecto.
            </Text>
          </View>
        ) : (
          leadsFiltrados.map((lead) => (
            <View key={lead.id} style={styles.leadCard}>
              <View style={styles.leadHeader}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    flex: 1,
                  }}
                >
                  <View
                    style={[
                      styles.statusIndicator,
                      {
                        backgroundColor: getStatusColor(lead.status_termometro),
                      },
                    ]}
                  />
                  <Text style={styles.leadName} numberOfLines={1}>
                    {lead.nome}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => excluirLead(lead.id)}
                  style={{ padding: 4 }}
                >
                  <Feather name="trash-2" size={16} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={styles.leadInfoRow}>
                <Ionicons
                  name="call-outline"
                  size={14}
                  color="#94A3B8"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.leadInfoText}>
                  {lead.telefone || "Sem contato"}
                </Text>
              </View>
              <View style={styles.leadInfoRow}>
                <Ionicons
                  name="cube-outline"
                  size={14}
                  color="#94A3B8"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.leadInfoText}>
                  {lead.nome_produto || "Produto Não Informado"}
                </Text>
              </View>

              {lead.observacoes ? (
                <View style={styles.obsBox}>
                  <Text style={styles.obsText} numberOfLines={2}>
                    {lead.observacoes}
                  </Text>
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => atualizarStatusLead(lead.id, "Em Negociação")}
                >
                  <Ionicons
                    name="chatbubbles-outline"
                    size={16}
                    color="#F59E0B"
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.actionBtnText, { color: "#F59E0B" }]}>
                    Negociar
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => atualizarStatusLead(lead.id, "Fechado")}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={16}
                    color="#10B981"
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.actionBtnText, { color: "#10B981" }]}>
                    Fechar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* MODAL BOTTOM SHEET REESTRUTURADO */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPressOut={() => setModalVisible(false)}
        >
          <KeyboardAvoidingView
            // A CORREÇÃO MÁGICA: No Android, deixamos o sistema nativo lidar com o teclado
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.keyboardAvoidingView}
          >
            {/* O "e.stopPropagation()" impede que clicar no modal feche a janela sem querer */}
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalContent}>
                <View style={styles.modalDragHandle} />

                {/* Adicionado keyboardShouldPersistTaps para fechar o teclado ao rolar */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ paddingBottom: 20 }}
                >
                  <Text style={styles.modalTitle}>Novo Lead</Text>

                  <Text style={styles.modalLabel}>Nome do Cliente</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ex: Maria Silva"
                    placeholderTextColor="#475569"
                    value={nomeLead}
                    onChangeText={setNomeLead}
                  />

                  <Text style={styles.modalLabel}>WhatsApp / Telefone</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ex: (11) 99999-9999"
                    placeholderTextColor="#475569"
                    keyboardType="phone-pad"
                    value={telefoneLead}
                    onChangeText={setTelefoneLead}
                  />

                  <Text style={styles.modalLabel}>Produto de Interesse</Text>
                  {produtos.length > 0 ? (
                    <View style={styles.chipContainer}>
                      {produtos.map((p) => (
                        <TouchableOpacity
                          key={p.id}
                          style={[
                            styles.chipItem,
                            produtoSelecionado === p.id &&
                              styles.chipItemActive,
                          ]}
                          onPress={() => setProdutoSelecionado(p.id)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              produtoSelecionado === p.id &&
                                styles.chipTextActive,
                            ]}
                          >
                            {p.nome_produto}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyStateSub}>
                      Cadastre produtos nas configurações primeiro.
                    </Text>
                  )}

                  <Text style={styles.modalLabel}>CEP / Bairro (Opcional)</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Ex: 01001-000 ou Centro"
                    placeholderTextColor="#475569"
                    value={cepEndereco}
                    onChangeText={setCepEndereco}
                  />

                  <Text style={styles.modalLabel}>
                    Anotações / Contexto (Opcional)
                  </Text>
                  <TextInput
                    style={[styles.modalInput, styles.textArea]}
                    placeholder="Ex: Cliente tem interesse para a próxima semana..."
                    placeholderTextColor="#475569"
                    multiline
                    value={observacoesLead}
                    onChangeText={setObservacoesLead}
                  />

                  <View style={styles.modalButtons}>
                    <TouchableOpacity
                      style={styles.modalCancelBtn}
                      onPress={() => setModalVisible(false)}
                    >
                      <Text style={styles.modalCancelBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.modalSaveBtn}
                      onPress={salvarNovoLead}
                    >
                      <Text style={styles.modalSaveBtnText}>Salvar Lead</Text>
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
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#F8FAFC" },
  addButtonHeader: { backgroundColor: "#10B981", padding: 8, borderRadius: 12 },

  filterContainer: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#334155",
    marginRight: 10,
    backgroundColor: "#1E293B",
  },
  filterText: { color: "#94A3B8", fontSize: 13, fontWeight: "500" },

  scrollContainer: { padding: 16, paddingBottom: 40 },

  emptyState: { alignItems: "center", justifyContent: "center", marginTop: 60 },
  emptyStateText: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 16,
  },
  emptyStateSub: {
    color: "#64748B",
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 20,
  },

  leadCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.03)",
  },
  leadHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  statusIndicator: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  leadName: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    paddingRight: 10,
  },
  leadInfoRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  leadInfoText: { color: "#94A3B8", fontSize: 13 },
  obsBox: {
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
  },
  obsText: { color: "#64748B", fontSize: 12, fontStyle: "italic" },

  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginTop: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
    paddingTop: 12,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  actionBtnText: { fontSize: 12, fontWeight: "600" },

  // --- MODAL NATIVE BOTTOM SHEET REESTRUTURADO ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  keyboardAvoidingView: {
    width: "100%",
  },
  modalContent: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 16,
    maxHeight: Platform.OS === "ios" ? "90%" : "100%", // Correção da altura limite
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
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
    marginBottom: 20,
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
  textArea: { height: 80, textAlignVertical: "top" },

  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  chipItem: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  chipItemActive: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  chipText: { color: "#94A3B8", fontSize: 13, fontWeight: "500" },
  chipTextActive: { color: "#10B981", fontWeight: "700" },

  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 10,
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
