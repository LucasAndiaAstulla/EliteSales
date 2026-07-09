import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Modal,
} from "react-native";
import {
  Ionicons,
  FontAwesome5,
  MaterialCommunityIcons,
  Feather,
} from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as SQLite from "expo-sqlite";
import { LineChart } from "react-native-chart-kit";
import { Calendar, LocaleConfig } from "react-native-calendars"; // NOVA BIBLIOTECA DO CALENDÁRIO

// Configuração do Calendário para Português
LocaleConfig.locales["pt-br"] = {
  monthNames: [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ],
  monthNamesShort: [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ],
  dayNames: [
    "Domingo",
    "Segunda",
    "Terça",
    "Quarta",
    "Quinta",
    "Sexta",
    "Sábado",
  ],
  dayNamesShort: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  today: "Hoje",
};
LocaleConfig.defaultLocale = "pt-br";

const db = SQLite.openDatabaseSync("elitesales.db");
const { width } = Dimensions.get("window");

export default function PerformanceScreen() {
  const router = useRouter();

  // Estados dos Gráficos e KPIs
  const [chartData, setChartData] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [melhorDia, setMelhorDia] = useState("-");
  const [recorde, setRecorde] = useState(0);
  const [mediaSemanal, setMediaSemanal] = useState(0);
  const [iniciativas, setIniciativas] = useState(0);
  const [insightInteligente, setInsightInteligente] = useState(
    "A analisar os seus dados...",
  );
  const [humorInsight, setHumorInsight] = useState("");

  // Estados do Calendário e Mentor
  const [markedDates, setMarkedDates] = useState({});
  const [dicaMentor, setDicaMentor] = useState(
    "Carregando dicas de alta performance...",
  );

  // Estados do Modal do Calendário
  const [modalDiaVisivel, setModalDiaVisivel] = useState(false);
  const [infoDiaSelecionado, setInfoDiaSelecionado] = useState(null);

  useFocusEffect(
    useCallback(() => {
      carregarAnaliseDeDados();
    }, []),
  );

  const carregarAnaliseDeDados = async () => {
    try {
      // 1. DADOS DO GRÁFICO (Vendas por Dia da Semana)
      const vendas = await db.getAllAsync(
        "SELECT data_venda FROM historico_vendas",
      );
      const contagemDias = [0, 0, 0, 0, 0, 0, 0];

      const relatorios = await db.getAllAsync(
        "SELECT data_registro, vendas_fechadas, pendencias FROM relatorios_diarios",
      );

      // Objeto para armazenar as marcações do calendário
      let marks = {};

      vendas.forEach((v) => {
        const dataObj = new Date(v.data_venda + "T12:00:00");
        const diaSemana = dataObj.getDay();
        if (!isNaN(diaSemana)) contagemDias[diaSemana]++;

        // Lógica do Calendário (Heatmap de Vendas)
        if (!marks[v.data_venda]) {
          marks[v.data_venda] = {
            customStyles: {
              container: { backgroundColor: "rgba(16, 185, 129, 0.2)" },
              text: { color: "#10B981", fontWeight: "bold" },
            },
            vendasDia: 0,
          };
        }
        marks[v.data_venda].vendasDia++;

        // Intensifica a cor verde dependendo do número de vendas (Heatmap)
        const intensidade = Math.min(
          0.2 + marks[v.data_venda].vendasDia * 0.15,
          0.9,
        );
        marks[v.data_venda].customStyles.container.backgroundColor =
          `rgba(16, 185, 129, ${intensidade})`;
        if (intensidade > 0.5)
          marks[v.data_venda].customStyles.text.color = "#0F172A"; // Contraste
      });

      if (Math.max(...contagemDias) > 0) setChartData(contagemDias);

      const nomesDias = [
        "Domingo",
        "Segunda",
        "Terça",
        "Quarta",
        "Quinta",
        "Sexta",
        "Sábado",
      ];
      let maxIdx = 0;
      contagemDias.forEach((qtd, idx) => {
        if (qtd > contagemDias[maxIdx]) maxIdx = idx;
      });
      setMelhorDia(contagemDias[maxIdx] > 0 ? nomesDias[maxIdx] : "-");

      // 2. LÓGICA DO CALENDÁRIO (Pins de Ideias)
      relatorios.forEach((r) => {
        if (r.pendencias) {
          try {
            const parsed = JSON.parse(r.pendencias);
            if (parsed.ideiaData && parsed.ideiaData.length === 10) {
              // Converte DD/MM/AAAA para YYYY-MM-DD
              const dataFormatada = parsed.ideiaData
                .split("/")
                .reverse()
                .join("-");

              if (!marks[dataFormatada]) {
                marks[dataFormatada] = {
                  customStyles: { container: {}, text: { color: "#F8FAFC" } },
                };
              }
              // Adiciona o Pin (Ponto Dourado)
              marks[dataFormatada].marked = true;
              marks[dataFormatada].dotColor = "#F59E0B";
              marks[dataFormatada].ideiaDescricao = parsed.ideiaDescricao;
              marks[dataFormatada].ideiaContexto = parsed.ideiaContexto;
            }
          } catch (e) {
            /* Compatibilidade */
          }
        }
      });
      setMarkedDates(marks);

      // 3. ANÁLISE DE MINDSET
      const humoresRes = await db.getAllAsync(`
        SELECT humor, AVG(vendas_fechadas) as media_vendas 
        FROM relatorios_diarios 
        GROUP BY humor 
        ORDER BY media_vendas DESC 
        LIMIT 1
      `);

      if (humoresRes.length > 0 && humoresRes[0].humor) {
        const h = humoresRes[0].humor;
        const texto =
          h === "feliz" || h === "motivado"
            ? `O seu estado emocional positivo tem impactado diretamente nas suas conversões.`
            : `Você tem fechado mais vendas mesmo em dias difíceis. Isso mostra resiliência!`;
        setHumorInsight(texto);
      }

      // 4. RECORDE, MÉDIA E INICIATIVAS
      let maiorVendaNumUnicoDia = 0;
      let somaTotalRelatorios = 0;

      relatorios.forEach((r) => {
        if (r.vendas_fechadas > maiorVendaNumUnicoDia)
          maiorVendaNumUnicoDia = r.vendas_fechadas;
        somaTotalRelatorios += r.vendas_fechadas;
      });

      setRecorde(maiorVendaNumUnicoDia);
      const diasTrabalhados = relatorios.length > 0 ? relatorios.length : 1;
      const calcMediaSemanal = Math.round(
        somaTotalRelatorios / Math.max(diasTrabalhados / 7, 1),
      );
      setMediaSemanal(calcMediaSemanal);

      const leadsRes = await db.getAllAsync(
        "SELECT COUNT(*) as count FROM leads",
      );
      const leadsCount = leadsRes[0].count;
      setIniciativas(leadsCount);

      // 5. GERADOR DE INSIGHT INTELIGENTE
      if (vendas.length === 0) {
        setInsightInteligente(
          "Ainda não registou vendas. Comece a prospectar para gerar gráficos!",
        );
      } else if (contagemDias[maxIdx] > 5) {
        setInsightInteligente(
          `Excelente ritmo! As suas estratégias de ${nomesDias[maxIdx]} estão a gerar picos de conversão.`,
        );
      } else {
        setInsightInteligente(
          "Desempenho estável. Foco em aumentar o volume de leads para gerar mais picos de vendas.",
        );
      }

      // 6. MENTOR VIRTUAL (Dicas Baseadas em Dados)
      const dicasGerais = [
        "A venda começa quando o cliente diz não. Entenda a objeção! (As Armas da Persuasão)",
        "Foque em resolver o problema do cliente, não apenas em fechar a venda. (SPIN Selling)",
        "Pequenos 'sim' ao longo da conversa levam ao 'SIM' final. Conduza o diálogo.",
        "Ouvir é mais importante do que falar. Deixe o cliente revelar a sua verdadeira dor.",
      ];

      if (leadsCount < 5) {
        setDicaMentor(
          "O seu CRM tem poucos leads. Lembre-se: 'A prospecção é o oxigénio do funil de vendas'. Reserve 1 hora amanhã só para encontrar novos clientes!",
        );
      } else if (maiorVendaNumUnicoDia > 0 && calcMediaSemanal < 3) {
        setDicaMentor(
          "Sabe como fechar negócios, mas o volume está baixo. Foco na constância: 'Pequenas ações diárias superam grandes picos esporádicos.'",
        );
      } else if (calcMediaSemanal >= 10) {
        setDicaMentor(
          "Ritmo excelente! A regra agora é: 'Mantenha o pipeline cheio e peça indicações aos clientes que acabaram de fechar.'",
        );
      } else {
        setDicaMentor(
          dicasGerais[Math.floor(Math.random() * dicasGerais.length)],
        );
      }
    } catch (error) {
      console.error("Erro ao carregar análise: ", error);
    }
  };

  const handleDayPress = (day) => {
    const detalhes = markedDates[day.dateString];
    if (detalhes && (detalhes.vendasDia > 0 || detalhes.ideiaDescricao)) {
      setInfoDiaSelecionado({
        data: day.dateString.split("-").reverse().join("/"),
        vendas: detalhes.vendasDia || 0,
        ideia: detalhes.ideiaDescricao || null,
        contexto: detalhes.ideiaContexto || null,
      });
      setModalDiaVisivel(true);
    }
  };

  // Configuração Visual do Gráfico
  const chartConfig = {
    backgroundColor: "#1E293B",
    backgroundGradientFrom: "#1E293B",
    backgroundGradientTo: "#0F172A",
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(148, 163, 184, ${opacity})`,
    style: { borderRadius: 16 },
    propsForDots: { r: "5", strokeWidth: "2", stroke: "#0F172A" },
    propsForBackgroundLines: {
      strokeDasharray: "",
      stroke: "rgba(255,255,255,0.05)",
    },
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
        <Text style={styles.headerTitle}>Analytics Avançado</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* MENTOR VIRTUAL (Coach Integrado) */}
        <View style={styles.mentorBox}>
          <View style={styles.mentorIconWrapper}>
            <MaterialCommunityIcons
              name="school-outline"
              size={26}
              color="#0EA5E9"
            />
          </View>
          <View style={styles.insightTexts}>
            <Text style={styles.mentorTitle}>Dica do Mentor</Text>
            <Text style={styles.insightDescription}>{dicaMentor}</Text>
          </View>
        </View>

        {/* INSIGHT INTELIGENTE */}
        <View style={styles.insightBox}>
          <View style={styles.insightIconWrapper}>
            <Ionicons name="bulb" size={22} color="#F59E0B" />
          </View>
          <View style={styles.insightTexts}>
            <Text style={styles.insightTitle}>Resumo Inteligente</Text>
            <Text style={styles.insightDescription}>{insightInteligente}</Text>
          </View>
        </View>

        {/* CALENDÁRIO ESTRATÉGICO (Ideias x Vendas) */}
        <View style={styles.chartCard}>
          <Text style={styles.chartCardTitle}>Calendário Estratégico</Text>
          <Text style={styles.chartCardSubtitle}>
            Acompanhe o impacto das suas ideias nas vendas
          </Text>

          <Calendar
            markingType={"custom"}
            markedDates={markedDates}
            onDayPress={handleDayPress}
            theme={{
              calendarBackground: "transparent",
              textSectionTitleColor: "#94A3B8",
              selectedDayBackgroundColor: "#10B981",
              selectedDayTextColor: "#ffffff",
              todayTextColor: "#0EA5E9",
              dayTextColor: "#F8FAFC",
              textDisabledColor: "#334155",
              monthTextColor: "#F8FAFC",
              arrowColor: "#10B981",
              textDayFontWeight: "500",
              textMonthFontWeight: "bold",
            }}
            style={{ borderRadius: 12, marginTop: 10 }}
          />
          <View style={styles.calendarLegend}>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendColor,
                  { backgroundColor: "rgba(16, 185, 129, 0.4)" },
                ]}
              />
              <Text style={styles.legendText}>Vendas (Heatmap)</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendColor,
                  {
                    backgroundColor: "#F59E0B",
                    borderRadius: 10,
                    width: 8,
                    height: 8,
                  },
                ]}
              />
              <Text style={styles.legendText}>Ideia Projetada</Text>
            </View>
          </View>
        </View>

        {/* GRÁFICO DE TENDÊNCIAS */}
        <View style={styles.chartCard}>
          <Text style={styles.chartCardTitle}>Curva de Conversão Semanal</Text>
          <Text style={styles.chartCardSubtitle}>
            Volume de vendas por dia da semana
          </Text>

          <LineChart
            data={{
              labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
              datasets: [{ data: chartData }],
            }}
            width={width - 64}
            height={200}
            yAxisInterval={1}
            chartConfig={chartConfig}
            bezier
            style={styles.graphStyle}
            withVerticalLines={false}
          />
        </View>

        {/* MÉTRICAS CHAVE */}
        <Text style={styles.sectionLabel}>
          Indicadores de Performance (KPIs)
        </Text>
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <View style={styles.kpiIconRow}>
              <Feather name="calendar" size={18} color="#0EA5E9" />
            </View>
            <Text style={styles.kpiValue}>{melhorDia}</Text>
            <Text style={styles.kpiLabel}>Melhor Dia</Text>
          </View>
          <View style={styles.kpiCard}>
            <View style={styles.kpiIconRow}>
              <Feather name="award" size={18} color="#10B981" />
            </View>
            <Text style={styles.kpiValue}>{recorde}</Text>
            <Text style={styles.kpiLabel}>Recorde Único</Text>
          </View>
        </View>

        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <View style={styles.kpiIconRow}>
              <Feather name="users" size={18} color="#8B5CF6" />
            </View>
            <Text style={styles.kpiValue}>{iniciativas}</Text>
            <Text style={styles.kpiLabel}>Leads no CRM</Text>
          </View>
          <View style={styles.kpiCard}>
            <View style={styles.kpiIconRow}>
              <Feather name="trending-up" size={18} color="#F59E0B" />
            </View>
            <Text style={styles.kpiValue}>{mediaSemanal}</Text>
            <Text style={styles.kpiLabel}>Média Semanal</Text>
          </View>
        </View>

        {/* ANÁLISE DE MINDSET */}
        {humorInsight ? (
          <View style={styles.mindsetCard}>
            <Text style={styles.mindsetTitle}>Inteligência Emocional</Text>
            <Text style={styles.mindsetText}>{humorInsight}</Text>
            <View style={styles.mindsetVisual}>
              <MaterialCommunityIcons
                name="brain"
                size={24}
                color="#8B5CF6"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.mindsetHighlight}>
                A mente comanda o resultado.
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* MODAL DE DETALHES DO DIA DO CALENDÁRIO */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalDiaVisivel}
        onRequestClose={() => setModalDiaVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Resumo do Dia</Text>
              <Text style={styles.modalDate}>{infoDiaSelecionado?.data}</Text>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.modalRow}>
                <Ionicons name="cart" size={20} color="#10B981" />
                <Text style={styles.modalRowText}>
                  Vendas realizadas:{" "}
                  <Text style={{ fontWeight: "bold", color: "#10B981" }}>
                    {infoDiaSelecionado?.vendas}
                  </Text>
                </Text>
              </View>

              {infoDiaSelecionado?.ideia && (
                <View style={styles.modalIdeaBox}>
                  <Text style={styles.modalIdeaLabel}>💡 Ideia Projetada:</Text>
                  <Text style={styles.modalIdeaText}>
                    {infoDiaSelecionado?.ideia}
                  </Text>
                  {infoDiaSelecionado?.contexto && (
                    <Text style={styles.modalIdeaContext}>
                      Contexto: {infoDiaSelecionado?.contexto}
                    </Text>
                  )}
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setModalDiaVisivel(false)}
            >
              <Text style={styles.modalCloseBtnText}>Fechar</Text>
            </TouchableOpacity>
          </View>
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
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#F8FAFC",
    letterSpacing: 0.5,
  },
  scrollContainer: { padding: 16, paddingBottom: 40 },

  // MENTOR E INSIGHT BOX
  mentorBox: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.2)",
    marginBottom: 12,
    alignItems: "center",
  },
  mentorIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(14, 165, 233, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  mentorTitle: {
    color: "#0EA5E9",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },

  insightBox: {
    flexDirection: "row",
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.2)",
    marginBottom: 20,
    alignItems: "center",
  },
  insightIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  insightTexts: { flex: 1 },
  insightTitle: {
    color: "#F59E0B",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  insightDescription: { color: "#F8FAFC", fontSize: 13, lineHeight: 20 },

  // GRÁFICOS E CALENDÁRIO
  chartCard: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  chartCardTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 2,
  },
  chartCardSubtitle: { color: "#94A3B8", fontSize: 12, marginBottom: 10 },
  graphStyle: { borderRadius: 16, paddingTop: 10 },

  calendarLegend: {
    flexDirection: "row",
    marginTop: 12,
    justifyContent: "center",
    gap: 16,
  },
  legendItem: { flexDirection: "row", alignItems: "center" },
  legendColor: { width: 14, height: 14, borderRadius: 4, marginRight: 6 },
  legendText: { color: "#94A3B8", fontSize: 11 },

  // KPIs
  sectionLabel: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
    marginLeft: 4,
    marginTop: 8,
  },
  kpiGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.03)",
  },
  kpiIconRow: { marginBottom: 12 },
  kpiValue: {
    color: "#F8FAFC",
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 4,
  },
  kpiLabel: { color: "#94A3B8", fontSize: 12, fontWeight: "500" },

  // MINDSET CARD
  mindsetCard: {
    backgroundColor: "#172033",
    borderRadius: 16,
    padding: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.3)",
  },
  mindsetTitle: {
    color: "#8B5CF6",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  mindsetText: {
    color: "#F8FAFC",
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 16,
  },
  mindsetVisual: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(139, 92, 246, 0.1)",
    padding: 10,
    borderRadius: 10,
  },
  mindsetHighlight: { color: "#A78BFA", fontSize: 13, fontWeight: "600" },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.8)",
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
    borderColor: "rgba(255,255,255,0.1)",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingBottom: 16,
    marginBottom: 16,
  },
  modalTitle: { color: "#F8FAFC", fontSize: 18, fontWeight: "700" },
  modalDate: { color: "#0EA5E9", fontSize: 14, fontWeight: "600" },
  modalBody: { marginBottom: 24 },
  modalRow: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  modalRowText: { color: "#F8FAFC", fontSize: 16, marginLeft: 10 },
  modalIdeaBox: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  modalIdeaLabel: {
    color: "#F59E0B",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  modalIdeaText: { color: "#F8FAFC", fontSize: 15, marginBottom: 4 },
  modalIdeaContext: { color: "#94A3B8", fontSize: 12, fontStyle: "italic" },
  modalCloseBtn: {
    backgroundColor: "#334155",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  modalCloseBtnText: { color: "#F8FAFC", fontWeight: "700", fontSize: 15 },
});
