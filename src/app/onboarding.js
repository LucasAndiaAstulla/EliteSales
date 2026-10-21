import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ScrollView,
  Alert,
} from "react-native";
import {
  Ionicons,
  FontAwesome5,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function OnboardingScreen() {
  const router = useRouter();

  // Controle de Etapas (1 a 4)
  const [step, setStep] = useState(1);

  // Estados dos Formulários
  const [nome, setNome] = useState("");
  const [nicho, setNicho] = useState("");
  const [nomeProduto, setNomeProduto] = useState("");
  const [precoProduto, setPrecoProduto] = useState("");
  const [nomeMeta, setNomeMeta] = useState("");
  const [qtdMeta, setQtdMeta] = useState("");

  const nextStep = () => setStep(step + 1);
  const prevStep = () => setStep(step - 1);

  const finalizarSetup = async () => {
    if (!nome || !nomeProduto || !precoProduto || !nomeMeta || !qtdMeta) {
      Alert.alert(
        "Faltam informações",
        "Por favor, preencha os campos essenciais para ligarmos os motores!",
      );
      return;
    }

    try {
      // 1. Salvar Perfil
      await db.runAsync(
        "UPDATE configuracoes SET nome_usuario = ?, nicho_mercado = ? WHERE id = 1",
        [nome, nicho || "Geral"],
      );

      // 2. Salvar Produto Inicial (Marcado como Principal)
      const precoNum = parseFloat(precoProduto.replace(",", ".")) || 0;
      await db.runAsync(
        "INSERT INTO produtos (nome_produto, valor_base, is_main, conta_para_meta) VALUES (?, ?, 1, 1)",
        [nomeProduto, precoNum],
      );

      // 3. Salvar Primeira Meta
      const metaNum = parseInt(qtdMeta) || 10;
      await db.runAsync(
        "INSERT INTO metas (nome_meta, vendas_requeridas, is_active) VALUES (?, ?, 1)",
        [nomeMeta, metaNum],
      );

      // Finaliza e vai para a Home
      router.replace("/");
    } catch (error) {
      console.error("Erro ao salvar onboarding:", error);
      Alert.alert("Erro", "Ocorreu um erro ao preparar o seu ambiente.");
    }
  };

  // --- RENDERIZADORES DE CADA ETAPA ---

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconCircleHero}>
        <FontAwesome5 name="rocket" size={64} color="#10B981" />
      </View>
      <Text style={styles.heroTitle}>
        Domine suas vendas. Esmague suas metas.
      </Text>
      <Text style={styles.heroSubtitle}>
        O EliteSales não é apenas um aplicativo. É o seu novo centro de comando
        comercial para atingir a alta performance.
      </Text>
      <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
        <Text style={styles.primaryButtonText}>Começar a Evolução</Text>
        <Ionicons name="arrow-forward" size={20} color="#0F172A" />
      </TouchableOpacity>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Seu Arsenal Completo</Text>
      <Text style={styles.stepDesc}>
        Veja o que preparamos para alavancar os seus resultados diários:
      </Text>

      <View style={styles.featureBox}>
        <View style={styles.featureIcon}>
          <Ionicons name="wallet" size={24} color="#0EA5E9" />
        </View>
        <View style={styles.featureTextContainer}>
          <Text style={styles.featureTitle}>Motor Financeiro</Text>
          <Text style={styles.featureDesc}>
            Saiba exatamente quanto vai ganhar de comissão hoje e no fim do mês.
          </Text>
        </View>
      </View>

      <View style={styles.featureBox}>
        <View style={styles.featureIcon}>
          <MaterialCommunityIcons
            name="target-account"
            size={24}
            color="#F59E0B"
          />
        </View>
        <View style={styles.featureTextContainer}>
          <Text style={styles.featureTitle}>CRM no Bolso</Text>
          <Text style={styles.featureDesc}>
            Nunca mais perca o controle de um Lead quente ou de um
            acompanhamento.
          </Text>
        </View>
      </View>

      <View style={styles.featureBox}>
        <View style={styles.featureIcon}>
          <FontAwesome5 name="medal" size={22} color="#8B5CF6" />
        </View>
        <View style={styles.featureTextContainer}>
          <Text style={styles.featureTitle}>Carreira Gamificada</Text>
          <Text style={styles.featureDesc}>
            Ganhe XP, suba de patente e seja recompensado pelo seu esforço
            contínuo.
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
        <Text style={styles.primaryButtonText}>Incrível, quero começar!</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Identidade do Consultor</Text>
      <Text style={styles.stepDesc}>
        Como devemos chamá-lo no seu novo Dashboard?
      </Text>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Seu Nome ou Apelido</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Lucas Andia"
          placeholderTextColor="#475569"
          value={nome}
          onChangeText={setNome}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Qual é o seu nicho de atuação?</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Imóveis, SaaS, Seguros, Varejo..."
          placeholderTextColor="#475569"
          value={nicho}
          onChangeText={setNicho}
        />
      </View>

      {nome.length > 2 && (
        <View style={styles.greetingBox}>
          <Text style={styles.greetingText}>
            Excelente,{" "}
            <Text style={{ fontWeight: "bold", color: "#10B981" }}>{nome}</Text>
            ! Prepare-se para decolar.
          </Text>
        </View>
      )}

      <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
        <Text style={styles.primaryButtonText}>Próximo Passo</Text>
        <Ionicons name="arrow-forward" size={20} color="#0F172A" />
      </TouchableOpacity>
    </View>
  );

  const renderStep4 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Configuração Inicial</Text>
      <Text style={styles.stepDesc}>
        Para a engrenagem girar, precisamos do básico.
      </Text>

      {/* O AVISO ESTRATÉGICO */}
      <View style={styles.infoAlertBox}>
        <Ionicons
          name="information-circle"
          size={28}
          color="#0EA5E9"
          style={{ marginRight: 12 }}
        />
        <Text style={styles.infoAlertText}>
          Fique tranquilo! Cadastre apenas o{" "}
          <Text style={{ fontWeight: "bold", color: "#F8FAFC" }}>
            seu produto principal e uma meta inicial
          </Text>{" "}
          aqui. Você poderá adicionar dezenas de outros produtos e personalizar
          o seu modelo de comissões completo dentro das Configurações do app
          depois.
        </Text>
      </View>

      <View style={styles.inputRow}>
        <View style={[styles.inputGroup, { flex: 2, marginRight: 10 }]}>
          <Text style={styles.inputLabel}>Seu Produto Principal</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Plano Start"
            placeholderTextColor="#475569"
            value={nomeProduto}
            onChangeText={setNomeProduto}
          />
        </View>
        <View style={[styles.inputGroup, { flex: 1 }]}>
          <Text style={styles.inputLabel}>Preço (R$)</Text>
          <TextInput
            style={styles.input}
            placeholder="150.00"
            keyboardType="numeric"
            placeholderTextColor="#475569"
            value={precoProduto}
            onChangeText={setPrecoProduto}
          />
        </View>
      </View>

      <View style={styles.inputRow}>
        <View style={[styles.inputGroup, { flex: 2, marginRight: 10 }]}>
          <Text style={styles.inputLabel}>Sua Primeira Meta</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Meta Bronze"
            placeholderTextColor="#475569"
            value={nomeMeta}
            onChangeText={setNomeMeta}
          />
        </View>
        <View style={[styles.inputGroup, { flex: 1 }]}>
          <Text style={styles.inputLabel}>Qtd Vendas</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: 10"
            keyboardType="numeric"
            placeholderTextColor="#475569"
            value={qtdMeta}
            onChangeText={setQtdMeta}
          />
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          { backgroundColor: "#10B981", marginTop: 10 },
        ]}
        onPress={finalizarSetup}
      >
        <MaterialCommunityIcons
          name="engine-outline"
          size={22}
          color="#0F172A"
          style={{ marginRight: 8 }}
        />
        <Text style={styles.primaryButtonText}>
          Ligar os Motores e Começar!
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Header com Botão de Voltar (se não for o passo 1) */}
          <View style={styles.header}>
            {step > 1 ? (
              <TouchableOpacity style={styles.backButton} onPress={prevStep}>
                <Ionicons name="arrow-back" size={24} color="#94A3B8" />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}
            <Text style={styles.headerStepText}>Passo {step} de 4</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Renderização Condicional da Etapa */}
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
        </ScrollView>

        {/* Indicadores de Progresso (Dots) */}
        <View style={styles.dotsContainer}>
          {[1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={[styles.dot, step === i && styles.dotActive]}
            />
          ))}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  scrollContainer: { flexGrow: 1, justifyContent: "center", padding: 24 },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    position: "absolute",
    top: 20,
    left: 24,
    right: 24,
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerStepText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  stepContainer: { flex: 1, justifyContent: "center", paddingTop: 60 },

  // Step 1: Hero
  iconCircleHero: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 40,
    borderWidth: 2,
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  heroTitle: {
    color: "#F8FAFC",
    fontSize: 36,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 42,
  },
  heroSubtitle: {
    color: "#94A3B8",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 50,
    paddingHorizontal: 10,
  },

  // Comum para Steps 2, 3 e 4
  stepTitle: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 10,
  },
  stepDesc: {
    color: "#94A3B8",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 30,
  },

  // Step 2: Features
  featureBox: {
    flexDirection: "row",
    backgroundColor: "#1E293B",
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.03)",
  },
  featureIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  featureTextContainer: { flex: 1 },
  featureTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  featureDesc: { color: "#94A3B8", fontSize: 13, lineHeight: 18 },

  // Forms
  inputGroup: { marginBottom: 20 },
  inputRow: { flexDirection: "row", justifyContent: "space-between" },
  inputLabel: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: "#F8FAFC",
    fontSize: 16,
  },

  greetingBox: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.2)",
    marginBottom: 20,
  },
  greetingText: { color: "#D1D5DB", fontSize: 15, textAlign: "center" },

  infoAlertBox: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.3)",
    marginBottom: 24,
    alignItems: "center",
  },
  infoAlertText: { flex: 1, color: "#BAE6FD", fontSize: 13, lineHeight: 20 },

  // Botões e Progresso
  primaryButton: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "800",
    marginRight: 8,
  },

  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: Platform.OS === "ios" ? 20 : 40,
    paddingTop: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#334155",
    marginHorizontal: 6,
  },
  dotActive: { width: 24, backgroundColor: "#10B981" },
});
