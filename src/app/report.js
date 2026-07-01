import React, { useState } from "react";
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
  MaterialCommunityIcons,
  Feather,
  FontAwesome5,
} from "@expo/vector-icons";
import { useRouter } from "expo-router";

export default function DailyReportScreen() {
  const router = useRouter();

  // Estados dos Contadores - Agora com termos universais de vendas
  const [metricas, setMetricas] = useState({
    vendasFechadas: 1,
    novosLeads: 5,
    reunioesVisitas: 2,
    propostasEnviadas: 3,
    followUps: 8,
  });

  // Estados dos Textos (Desafios e Pendências)
  const [desafios, setDesafios] = useState("");
  const [pendencias, setPendencias] = useState("");
  const [melhorar, setMelhorar] = useState("");
  const [ideias, setIdeias] = useState("");

  // Estado do Humor
  const [humor, setHumor] = useState("normal");

  const alterarMetrica = (chave, operacao) => {
    setMetricas((prev) => ({
      ...prev,
      [chave]:
        operacao === "add"
          ? prev[chave] + 1
          : prev[chave] > 0
            ? prev[chave] - 1
            : 0,
    }));
  };

  const StepperRow = ({ label, valor, chave }) => (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <TouchableOpacity
          style={styles.stepperBtn}
          onPress={() => alterarMetrica(chave, "sub")}
        >
          <Ionicons name="remove" size={16} color="#94A3B8" />
        </TouchableOpacity>
        <Text style={styles.stepperValue}>{valor}</Text>
        <TouchableOpacity
          style={[styles.stepperBtn, styles.stepperBtnAdd]}
          onPress={() => alterarMetrica(chave, "add")}
        >
          <Ionicons name="add" size={16} color="#10B981" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const enviarParaGerente = () => {
    const numeroGerente = "";
    const humorTexto =
      humor === "excelente"
        ? "😁 Excelente"
        : humor === "ruim"
          ? "😫 Difícil"
          : "🙂 Normal";

    // Texto formatado com termos gerais de mercado
    const relatorioTexto =
      `*Relatório Diário de Vendas*%0A%0A` +
      `*Métricas do Funil:*%0A` +
      `- Vendas/Contratos: ${metricas.vendasFechadas}%0A` +
      `- Novos Leads: ${metricas.novosLeads}%0A` +
      `- Reuniões/Visitas: ${metricas.reunioesVisitas}%0A` +
      `- Propostas Enviadas: ${metricas.propostasEnviadas}%0A` +
      `- Follow-ups (Retornos): ${metricas.followUps}%0A%0A` +
      `*Anotações do Dia:*%0A` +
      `- Principais Desafios: ${desafios || "Nenhum"}%0A` +
      `- Pendências p/ Amanhã: ${pendencias || "Nenhuma"}%0A%0A` +
      `*Feedback do Consultor:*%0A` +
      `- Humor de hoje: ${humorTexto}%0A` +
      `- Ponto de melhoria: ${melhorar || "Nenhum"}%0A` +
      `- Ideias: ${ideias || "Nenhuma"}`;

    const url = `whatsapp://send?phone=${numeroGerente}&text=${relatorioTexto}`;

    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Alert.alert("Erro", "WhatsApp não está instalado neste dispositivo.");
      }
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Fechamento Diário</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* CARD 1: MÉTRICAS DO FUNIL DE VENDAS */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons
                name="funnel"
                size={18}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Funil de Vendas</Text>
            </View>

            <View style={styles.divider} />

            <StepperRow
              label="Vendas Fechadas"
              valor={metricas.vendasFechadas}
              chave="vendasFechadas"
            />
            <StepperRow
              label="Novos Leads Prospectados"
              valor={metricas.novosLeads}
              chave="novosLeads"
            />
            <StepperRow
              label="Reuniões / Visitas"
              valor={metricas.reunioesVisitas}
              chave="reunioesVisitas"
            />
            <StepperRow
              label="Propostas Enviadas"
              valor={metricas.propostasEnviadas}
              chave="propostasEnviadas"
            />
            <StepperRow
              label="Follow-ups Realizados"
              valor={metricas.followUps}
              chave="followUps"
            />
          </View>

          {/* CARD 2: ANOTAÇÕES E PENDÊNCIAS */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={18}
                color="#F59E0B"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Registro do Dia</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.inputLabel}>
              Principais desafios ou objeções de hoje:
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ex: Clientes achando o preço alto, choveu muito..."
              placeholderTextColor="#475569"
              multiline={true}
              value={desafios}
              onChangeText={setDesafios}
            />

            <Text style={[styles.inputLabel, { marginTop: 16 }]}>
              Pendências para amanhã:
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ex: Ligar para o cliente João, enviar contrato..."
              placeholderTextColor="#475569"
              multiline={true}
              value={pendencias}
              onChangeText={setPendencias}
            />
          </View>

          {/* CARD 3: INFORMAÇÕES ADICIONAIS & HUMOR (MANTIDO) */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Feather
                name="smile"
                size={18}
                color="#10B981"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Avaliação Pessoal</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.inputLabel}>
              Como foi o seu dia de trabalho hoje?
            </Text>
            <View style={styles.moodRow}>
              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "ruim" && styles.moodBtnActiveRuim,
                ]}
                onPress={() => setHumor("ruim")}
              >
                <Text style={styles.moodEmoji}>😫</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "ruim" && styles.moodTextActiveRuim,
                  ]}
                >
                  Difícil
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "normal" && styles.moodBtnActiveNormal,
                ]}
                onPress={() => setHumor("normal")}
              >
                <Text style={styles.moodEmoji}>🙂</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "normal" && styles.moodTextActiveNormal,
                  ]}
                >
                  Normal
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "excelente" && styles.moodBtnActiveExcelente,
                ]}
                onPress={() => setHumor("excelente")}
              >
                <Text style={styles.moodEmoji}>😁</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "excelente" && styles.moodTextActiveExcelente,
                  ]}
                >
                  Excelente
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { marginTop: 16 }]}>
              O que pode ser melhorado?
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Sua percepção..."
              placeholderTextColor="#475569"
              value={melhorar}
              onChangeText={setMelhorar}
            />

            <Text style={[styles.inputLabel, { marginTop: 16 }]}>
              Ideias para aplicar amanhã:
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Estratégias novas..."
              placeholderTextColor="#475569"
              value={ideias}
              onChangeText={setIdeias}
            />
          </View>

          <View style={styles.actionContainer}>
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() =>
                Alert.alert("Sucesso", "Relatório salvo no aparelho!")
              }
            >
              <Ionicons
                name="save-outline"
                size={18}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.saveBtnText}>Salvar Local</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sendBtn}
              onPress={enviarParaGerente}
            >
              <FontAwesome5
                name="paper-plane"
                size={16}
                color="#0F172A"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.sendBtnText}>Enviar para Gerente</Text>
            </TouchableOpacity>
          </View>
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
  scrollContainer: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    marginBottom: 16,
  },
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.02)",
  },
  stepperLabel: { color: "#94A3B8", fontSize: 13, fontWeight: "500", flex: 1 },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  stepperBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "rgba(248, 250, 252, 0.05)",
  },
  stepperBtnAdd: { backgroundColor: "rgba(16, 185, 129, 0.1)" },
  stepperValue: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    width: 36,
    textAlign: "center",
  },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 2,
  },
  input: {
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#F8FAFC",
    fontSize: 14,
  },
  textArea: { height: 80, textAlignVertical: "top" },
  moodRow: { flexDirection: "row", justifyContent: "space-between" },
  moodBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    marginHorizontal: 4,
  },
  moodEmoji: { fontSize: 24, marginBottom: 4 },
  moodText: { color: "#64748B", fontSize: 11, fontWeight: "600" },
  moodBtnActiveRuim: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "#EF4444",
  },
  moodTextActiveRuim: { color: "#EF4444" },
  moodBtnActiveNormal: {
    backgroundColor: "rgba(56, 189, 248, 0.1)",
    borderColor: "#38BDF8",
  },
  moodTextActiveNormal: { color: "#38BDF8" },
  moodBtnActiveExcelente: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "#10B981",
  },
  moodTextActiveExcelente: { color: "#10B981" },
  actionContainer: { marginTop: 8 },
  saveBtn: {
    flexDirection: "row",
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#0EA5E9",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  saveBtnText: { color: "#0EA5E9", fontWeight: "700", fontSize: 14 },
  sendBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnText: { color: "#0F172A", fontWeight: "700", fontSize: 14 },
});
