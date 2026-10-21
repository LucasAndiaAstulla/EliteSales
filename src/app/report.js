import React, { useState, useCallback } from "react";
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
  StatusBar,
} from "react-native";
import {
  Ionicons,
  MaterialCommunityIcons,
  Feather,
  FontAwesome5,
} from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function DailyReportScreen() {
  const router = useRouter();

  // 1. Estados Dinâmicos de Produtos e Vendas
  const [produtosComVendas, setProdutosComVendas] = useState([]);
  const [nomeConsultor, setNomeConsultor] = useState("Consultor");
  const [cargoConsultor, setCargoConsultor] = useState(
    "Consultor(a) Comercial",
  );

  // 2. Estados de Anotações do Dia (Revertido para Desafios e Pendências)
  const [desafios, setDesafios] = useState("");
  const [pendencias, setPendencias] = useState("");

  // 3. Estados de Ideias Estruturadas
  const [ideiaDescricao, setIdeiaDescricao] = useState("");
  const [ideiaData, setIdeiaData] = useState("");
  const [ideiaDataFim, setIdeiaDataFim] = useState(""); // NOVO CAMPO: Fim opcional
  const [ideiaContexto, setIdeiaContexto] = useState("");

  // 4. Estado de Mindset Evoluído
  const [humor, setHumor] = useState("normal"); // 'irritado', 'triste', 'normal', 'feliz', 'motivado'

  useFocusEffect(
    useCallback(() => {
      carregarDadosDoDia();
    }, []),
  );

  const carregarDadosDoDia = async () => {
    try {
      const hoje = new Date().toISOString().split("T")[0];

      // Busca dados do Perfil
      const configRes = await db.getAllAsync(
        "SELECT nome_usuario, nicho_mercado FROM configuracoes LIMIT 1",
      );
      if (configRes.length > 0) {
        setNomeConsultor(configRes[0].nome_usuario || "Consultor");
        setCargoConsultor(
          configRes[0].nicho_mercado || "Consultor(a) Comercial",
        );
      }

      // Busca TODOS os produtos configurados
      const prodRes = await db.getAllAsync("SELECT * FROM produtos");

      // Busca a contagem de vendas de HOJE agrupada por produto
      const vendasHojeRes = await db.getAllAsync(`
        SELECT produto_id, COUNT(*) as count 
        FROM historico_vendas 
        WHERE data_venda = '${hoje}' 
        GROUP BY produto_id
      `);

      // Mapeia as contagens para criar um array dinâmico
      const countsMap = {};
      vendasHojeRes.forEach((v) => (countsMap[v.produto_id] = v.count));

      const prodsMapeados = prodRes.map((p) => ({
        ...p,
        count: countsMap[p.id] || 0,
      }));

      setProdutosComVendas(prodsMapeados);

      // Tenta buscar se o relatório de hoje já foi salvo parcialmente
      const relatorioRes = await db.getAllAsync(
        `SELECT * FROM relatorios_diarios WHERE data_registro = '${hoje}'`,
      );
      if (relatorioRes.length > 0) {
        const rel = relatorioRes[0];
        setHumor(rel.humor || "normal");
        setDesafios(rel.desafios || "");

        if (rel.pendencias) {
          try {
            // Lemos as pendências e a ideia do JSON salvo
            const parsed = JSON.parse(rel.pendencias);
            setPendencias(parsed.pendencias || "");
            setIdeiaDescricao(parsed.ideiaDescricao || "");
            setIdeiaData(parsed.ideiaData || "");
            setIdeiaDataFim(parsed.ideiaDataFim || "");
            setIdeiaContexto(parsed.ideiaContexto || "");
          } catch (e) {
            // Fallback caso seja um texto antigo
            setPendencias(rel.pendencias);
          }
        }
      } else {
        resetarCamposTexto();
      }
    } catch (error) {
      console.error("Erro ao carregar dados do dia: ", error);
    }
  };

  const resetarCamposTexto = () => {
    setDesafios("");
    setPendencias("");
    setIdeiaDescricao("");
    setIdeiaData("");
    setIdeiaDataFim("");
    setIdeiaContexto("");
    setHumor("normal");
  };

  const salvarRelatorio = async (
    totalVendas = 0,
    payloadPendenciasJson = null,
  ) => {
    try {
      const hoje = new Date().toISOString().split("T")[0];

      // Se payloadPendenciasJson não foi passado, montamos agora
      const pendenciasData =
        payloadPendenciasJson ||
        JSON.stringify({
          pendencias,
          ideiaDescricao,
          ideiaData,
          ideiaDataFim,
          ideiaContexto,
        });

      let totalGeralVendas = totalVendas;
      if (totalVendas === 0) {
        produtosComVendas.forEach((p) => {
          totalGeralVendas += p.count;
        });
      }

      await db.runAsync(
        "INSERT OR REPLACE INTO relatorios_diarios (data_registro, vendas_fechadas, desafios, pendencias, humor) VALUES (?, ?, ?, ?, ?)",
        [hoje, totalGeralVendas, desafios, pendenciasData, humor],
      );
      await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
        "relatorio",
        50,
      ]);

      // CORREÇÃO: Disparar o Troféu O Estrategista (Troféu 2)
      const conqCheck = await db.getAllAsync(
        "SELECT COUNT(*) as qtd FROM conquistas WHERE codigo_trofeu = 'primeiro_relatorio'",
      );
      if (conqCheck[0].qtd === 0) {
        await db.runAsync("INSERT INTO conquistas (codigo_trofeu) VALUES (?)", [
          "primeiro_relatorio",
        ]);
        await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
          "conquistas",
          300,
        ]);
        Alert.alert(
          "🏆 Troféu Desbloqueado!",
          "O Estrategista! Você planejou o seu primeiro dia! (+300 XP)",
        );
      } else {
        Alert.alert(
          "Sucesso",
          "O seu diário de hoje foi salvo. Bom descanso! (+50 XP)",
        );
      }

      // Se foi chamado diretamente pelo botão de "Salvar", volta pra Home. Se foi pelo WhatsApp, não volta imediatamente.
      if (!payloadPendenciasJson) {
        router.back();
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Falha ao gravar o relatório.");
    }
  };

  // --- MÁSCARA AUTOMÁTICA DE DATA (Ex: 10/12/2026) ---
  const formatarDataInput = (text) => {
    let formatted = text.replace(/\D/g, "");
    if (formatted.length > 2)
      formatted = formatted.replace(/^(\d{2})(\d)/, "$1/$2");
    if (formatted.length > 5)
      formatted = formatted.replace(/^(\d{2})\/(\d{2})(\d)/, "$1/$2/$3");
    return formatted.substring(0, 10);
  };

  const handleDateChange = (text) => setIdeiaData(formatarDataInput(text));
  const handleDateFimChange = (text) =>
    setIdeiaDataFim(formatarDataInput(text));

  // --- FUNÇÕES DE CONTADOR DINÂMICO ---
  const registrarVendaProduto = async (produto) => {
    try {
      const hoje = new Date().toISOString().split("T")[0];
      await db.runAsync(
        "INSERT INTO historico_vendas (produto_id, valor_venda, comissao_ganha, data_venda) VALUES (?, ?, ?, ?)",
        [
          produto.id,
          produto.valor_base,
          produto.valor_base * (produto.porcentagem_comissao / 100),
          hoje,
        ],
      );
      carregarDadosDoDia();
    } catch (error) {
      console.error(error);
    }
  };

  const removerVendaProduto = async (produto) => {
    if (produto.count <= 0) return;
    try {
      const hoje = new Date().toISOString().split("T")[0];
      const ultimaVenda = await db.getAllAsync(
        `SELECT id FROM historico_vendas WHERE data_venda = '${hoje}' AND produto_id = ${produto.id} ORDER BY id DESC LIMIT 1`,
      );
      if (ultimaVenda.length > 0) {
        await db.runAsync("DELETE FROM historico_vendas WHERE id = ?", [
          ultimaVenda[0].id,
        ]);
        carregarDadosDoDia();
      }
    } catch (error) {
      console.error(error);
    }
  };

  // --- ENVIO E FORMATAÇÃO DO WHATSAPP ---
  const enviarParaGerente = async () => {
    try {
      const numeroGerente = "";
      const dataHojeFormatada = new Date().toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      });

      let projecaoVendasTexto = "";
      let totalGeralVendas = 0;
      produtosComVendas.forEach((p) => {
        projecaoVendasTexto += `▸ ${p.nome_produto.toUpperCase()}: ${p.count}%0A`;
        totalGeralVendas += p.count;
      });
      if (totalGeralVendas === 0) {
        projecaoVendasTexto = `▸ Nenhuma venda registrada hoje.%0A`;
      }

      const textoDatas = ideiaDataFim
        ? `${ideiaData} até ${ideiaDataFim}`
        : `${ideiaData}`;

      const blocoIdeia = ideiaDescricao
        ? `%0A💡 *IDEIA PARA APLICAR (Período: ${ideiaData ? textoDatas : "Sem data"}):*%0A` +
          `▸ Ideia: ${ideiaDescricao}%0A` +
          `▸ Contexto: ${ideiaContexto || "Nenhum contexto adicionado."}%0A`
        : "";

      // MONTAGEM DO TEXTO PROFISSIONAL (SEM O MINDSET)
      const relatorioTexto =
        `✅ *FECHAMENTO DE PLANTÃO* | ${dataHojeFormatada}%0A%0A` +
        `Consultor(a): ${nomeConsultor}%0A` +
        `${cargoConsultor} 🏆%0A%0A` +
        `📌 *PROJEÇÃO DE VENDAS HOJE:*%0A` +
        `${projecaoVendasTexto}%0A` +
        `📍 *REGISTROS OPERACIONAIS:*%0A` +
        `▸ Desafios e Objeções:%0A` +
        `  ${desafios || "Nenhum desafio reportado."}%0A%0A` +
        `▸ Pendências para amanhã:%0A` +
        `  ${pendencias || "Tudo em dia. Sem pendências."}%0A` +
        `${blocoIdeia}`;

      const url = `whatsapp://send?phone=${numeroGerente}&text=${relatorioTexto}`;

      // Salva no banco (Garante que os dados não se perdem antes do Zap)
      const hoje = new Date().toISOString().split("T")[0];
      const payloadPendencias = JSON.stringify({
        pendencias,
        ideiaDescricao,
        ideiaData,
        ideiaDataFim,
        ideiaContexto,
      });

      // Como o envio de WhatsApp também deve valer como "fazer o relatório", chamamos a função principal aqui!
      // Atualizamos a variável global 'vendasFechadas' que o salvarRelatorio usa para que não dê erro.
      await salvarRelatorio(totalGeralVendas, payloadPendencias);

      Linking.canOpenURL(url).then((supported) => {
        if (supported) Linking.openURL(url);
        else
          Alert.alert(
            "Aviso",
            "Relatório salvo! WhatsApp não encontrado no dispositivo.",
          );
      });
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Falha ao gerar relatório.");
    }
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
          <Text style={styles.headerTitle}>Fechamento de Plantão</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* =========================================================
              SEÇÃO 1: PROJEÇÃO DE VENDAS (CONTADORES DINÂMICOS)
          ========================================================= */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons
                name="bar-chart"
                size={18}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Projeção de Vendas Hoje</Text>
            </View>
            <View style={styles.divider} />

            {produtosComVendas.length === 0 ? (
              <Text style={styles.emptyText}>
                Cadastre produtos nas configurações primeiro.
              </Text>
            ) : (
              produtosComVendas.map((produto) => (
                <View key={produto.id} style={styles.stepperRow}>
                  <Text style={styles.stepperLabel}>
                    {produto.nome_produto.toUpperCase()}
                  </Text>
                  <View style={styles.stepperControls}>
                    <TouchableOpacity
                      style={styles.stepperBtn}
                      onPress={() => removerVendaProduto(produto)}
                    >
                      <Ionicons name="remove" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                    <Text style={styles.stepperValue}>{produto.count}</Text>
                    <TouchableOpacity
                      style={[styles.stepperBtn, styles.stepperBtnAdd]}
                      onPress={() => registrarVendaProduto(produto)}
                    >
                      <Ionicons name="add" size={16} color="#10B981" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* =========================================================
              SEÇÃO 2: REGISTRO DO DIA E PENDÊNCIAS
          ========================================================= */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={18}
                color="#F59E0B"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Anotações do Dia</Text>
            </View>
            <View style={styles.divider} />

            <Text style={styles.inputLabel}>
              Principais desafios ou objeções de hoje:
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ex: Clientes achando o preço alto..."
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
              placeholder="Ex: Retornar ligação para o João..."
              placeholderTextColor="#475569"
              multiline={true}
              value={pendencias}
              onChangeText={setPendencias}
            />
          </View>

          {/* =========================================================
              SEÇÃO 3: IDEIAS E ESTRATÉGIAS
          ========================================================= */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons
                name="lightbulb-on-outline"
                size={18}
                color="#10B981"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Ideias para Aplicar</Text>
            </View>
            <View style={styles.divider} />

            <Text style={styles.inputLabel}>Descrição da Ideia:</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Fazer campanha de indicação..."
              placeholderTextColor="#475569"
              value={ideiaDescricao}
              onChangeText={setIdeiaDescricao}
            />

            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Início:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  maxLength={10}
                  value={ideiaData}
                  onChangeText={handleDateChange}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Fim:</Text>
                <TextInput
                  style={styles.input}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  maxLength={10}
                  value={ideiaDataFim}
                  onChangeText={handleDateFimChange}
                />
              </View>
            </View>
            <View style={{ marginTop: 12 }}>
              <Text style={styles.inputLabel}>Contexto Breve:</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: P/ reativar ex-alunos"
                placeholderTextColor="#475569"
                value={ideiaContexto}
                onChangeText={setIdeiaContexto}
              />
            </View>
          </View>

          {/* =========================================================
              SEÇÃO 4: MINDSET DO DIA (EMOCIONAL)
          ========================================================= */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Feather
                name="activity"
                size={18}
                color="#8B5CF6"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>Seu Mindset Hoje</Text>
            </View>
            <View style={styles.divider} />

            <Text style={styles.inputLabel}>
              Como está seu nível de energia e emoção hoje?
            </Text>
            <View style={styles.moodRow}>
              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "irritado" && styles.moodBtnActiveIrritado,
                ]}
                onPress={() => setHumor("irritado")}
              >
                <Text style={styles.moodEmoji}>😡</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "irritado" && styles.moodTextActiveIrritado,
                  ]}
                >
                  Raiva
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "triste" && styles.moodBtnActiveTriste,
                ]}
                onPress={() => setHumor("triste")}
              >
                <Text style={styles.moodEmoji}>😔</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "triste" && styles.moodTextActiveTriste,
                  ]}
                >
                  Triste
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "normal" && styles.moodBtnActiveNormal,
                ]}
                onPress={() => setHumor("normal")}
              >
                <Text style={styles.moodEmoji}>😐</Text>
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
                  humor === "feliz" && styles.moodBtnActiveFeliz,
                ]}
                onPress={() => setHumor("feliz")}
              >
                <Text style={styles.moodEmoji}>🙂</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "feliz" && styles.moodTextActiveFeliz,
                  ]}
                >
                  Feliz
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moodBtn,
                  humor === "motivado" && styles.moodBtnActiveMotivado,
                ]}
                onPress={() => setHumor("motivado")}
              >
                <Text style={styles.moodEmoji}>🚀</Text>
                <Text
                  style={[
                    styles.moodText,
                    humor === "motivado" && styles.moodTextActiveMotivado,
                  ]}
                >
                  Motivado
                </Text>
              </TouchableOpacity>
            </View>

            {/* NOVO AVISO DE PRIVACIDADE DO MINDSET */}
            <View style={styles.privacyBadge}>
              <Ionicons
                name="lock-closed"
                size={14}
                color="#64748B"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.privacyText}>
                Apenas para você. Seu humor fica salvo localmente para
                estatísticas e não vai para o WhatsApp.
              </Text>
            </View>
          </View>

          {/* BOTÃO FINALIZAR */}
          <View style={styles.actionContainer}>
            <TouchableOpacity
              style={[
                styles.sendBtn,
                {
                  backgroundColor: "rgba(255,255,255,0.05)",
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.1)",
                },
              ]}
              onPress={() => salvarRelatorio()}
            >
              <Ionicons
                name="save-outline"
                size={20}
                color="#F8FAFC"
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.sendBtnText, { color: "#F8FAFC" }]}>
                Apenas Salvar no App
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={enviarParaGerente}
            >
              <FontAwesome5
                name="whatsapp"
                size={20}
                color="#0F172A"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.sendBtnText}>
                Finalizar Plantão (WhatsApp)
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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

  // Contadores Dinâmicos
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.02)",
  },
  stepperLabel: { color: "#94A3B8", fontSize: 13, fontWeight: "600", flex: 1 },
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
  emptyText: {
    color: "#64748B",
    fontSize: 13,
    textAlign: "center",
    fontStyle: "italic",
    marginVertical: 10,
  },

  // Inputs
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
  textArea: { height: 70, textAlignVertical: "top" },

  // Mood / Mindset
  moodRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  moodBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    marginHorizontal: 2,
  },
  moodEmoji: { fontSize: 22, marginBottom: 4 },
  moodText: {
    color: "#64748B",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  privacyBadge: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: 10,
    borderRadius: 10,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  privacyText: { flex: 1, color: "#64748B", fontSize: 11, lineHeight: 16 },

  // Cores ativas do Mood
  moodBtnActiveIrritado: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderColor: "#EF4444",
  },
  moodTextActiveIrritado: { color: "#EF4444" },
  moodBtnActiveTriste: {
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    borderColor: "#F59E0B",
  },
  moodTextActiveTriste: { color: "#F59E0B" },
  moodBtnActiveNormal: {
    backgroundColor: "rgba(148, 163, 184, 0.15)",
    borderColor: "#94A3B8",
  },
  moodTextActiveNormal: { color: "#F8FAFC" },
  moodBtnActiveFeliz: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderColor: "#10B981",
  },
  moodTextActiveFeliz: { color: "#10B981" },
  moodBtnActiveMotivado: {
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderColor: "#8B5CF6",
  },
  moodTextActiveMotivado: { color: "#8B5CF6" },

  actionContainer: { marginTop: 8 },
  sendBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 15 },
});
