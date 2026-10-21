import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Modal,
  Platform,
  StatusBar,
  Alert,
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

const db = SQLite.openDatabaseSync("elitesales.db");
const { width } = Dimensions.get("window");

// O nosso banco de dados fixo com o Playbook de Vendas
const DICIONARIO_DICAS = [
  {
    id: "dica_1",
    titulo: "O Poder do Silêncio",
    texto:
      "Após fazer a pergunta de fechamento ou apresentar o preço final, cale-se imediatamente. O primeiro que falar, perde. O silêncio gera um 'desconforto positivo' e transfere a responsabilidade da decisão para o cliente.",
    fonte: "A Bíblia das Vendas (Jeffrey Gitomer)",
  },
  {
    id: "dica_2",
    titulo: "Aversão à Perda",
    texto:
      "O cérebro tem o dobro da motivação para não perder algo do que para ganhar algo do mesmo valor. Em vez de dizer 'Comprando hoje você ganha X', tente 'Se deixarmos para amanhã, você perde a chance de ter X'.",
    fonte: "As Armas da Persuasão (Robert Cialdini)",
  },
  {
    id: "dica_3",
    titulo: "Isolando a Objeção",
    texto:
      "Quando o cliente diz 'Está caro', não dê desconto. Isole a objeção: 'Se o preço não fosse um problema, este produto resolve o que você precisa?'. Se disser sim, negocie. Se disser não, o problema é percepção de valor.",
    fonte: "SPIN Selling (Neil Rackham)",
  },
  {
    id: "dica_4",
    titulo: "Quebra de Padrão (Cold Call)",
    texto:
      "Não comece perguntando 'Tudo bem com o senhor?'. Quebre o padrão. Diga: 'Olá João, sei que não esperava a minha ligação. Posso roubar-lhe 30 segundos para explicar o motivo de forma direta?'",
    fonte: "Receita Previsível (Aaron Ross)",
  },
  {
    id: "dica_5",
    titulo: "Vender é Ouvir",
    texto:
      "Nas negociações de maior sucesso, o vendedor fala 46% do tempo e o cliente 54%. Não faça discursos. Faça 'Perguntas Abertas' (Como, O que, Por que) para fazer o cliente expor a própria dor.",
    fonte: "Gong.io / A Arte de Fazer Acontecer",
  },
  {
    id: "dica_6",
    titulo: "O Espelhamento (Rapport)",
    texto:
      "Repita, em tom de pergunta, as últimas 3 palavras que o cliente disse. Cliente: 'Estou preocupado com o prazo'. Você: 'Com o prazo?'. O cliente vai instintivamente explicar-se melhor e sentir-se ouvido.",
    fonte: "Negocie Como Se a Vida Dependesse Disso (Chris Voss)",
  },
  {
    id: "dica_7",
    titulo: "Ancoragem de Preço",
    texto:
      "O cérebro não sabe o que é caro ou barato sem comparação. Apresente sempre a sua opção mais cara primeiro. Quando o cliente vir a opção padrão em seguida, ela parecerá muito mais barata e justa.",
    fonte: "Previsivelmente Irracional (Dan Ariely)",
  },
  {
    id: "dica_8",
    titulo: "A Fortuna está no Follow-up",
    texto:
      "80% das vendas exigem 5 ou mais contatos após a 1ª reunião. 44% dos vendedores desistem após o 1º 'não'. O seu maior diferencial não é o talento, é a persistência.",
    fonte: "Prospecção Fanática (Jeb Blount)",
  },
  {
    id: "dica_9",
    titulo: "Fuga da Dor vs Busca pelo Prazer",
    texto:
      "Os seres humanos movem-se para fugir da dor ou buscar o prazer. Se ele quer 'fugir da dor', mostre como o seu produto o salva de um problema grave. Isso converte mais rápido do que prometer um cenário perfeito.",
    fonte: "Neurovendas (Tony Robbins)",
  },
  {
    id: "dica_10",
    titulo: "Postura e Desapego",
    texto:
      "Nunca demonstre fome pela venda. Tenha a postura de um médico: você dá um diagnóstico e receita a solução. Se o paciente não quiser tomar o remédio, o problema é dele, não seu.",
    fonte: "Metodologia Sandler Training",
  },
];

export default function PerformanceScreen() {
  const router = useRouter();

  // Estados dos Gráficos e KPIs
  const [chartData, setChartData] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [melhorDia, setMelhorDia] = useState("-");
  const [recorde, setRecorde] = useState(0);
  const [mediaSemanal, setMediaSemanal] = useState(0);
  const [iniciativas, setIniciativas] = useState(0);
  const [humorInsight, setHumorInsight] = useState("");

  // Estados dos Insights Diários
  const [dicasLidas, setDicasLidas] = useState([]);
  const [dicasBaseIndex, setDicasBaseIndex] = useState(0);
  const [modalDicaVisivel, setModalDicaVisivel] = useState(false);
  const [dicaSelecionada, setDicaSelecionada] = useState(null);
  const [timerAtivo, setTimerAtivo] = useState(0);

  const timerRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      carregarAnaliseDeDados();
      carregarDicasLidas();
    }, []),
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const coletarRecompensa = async () => {
    if (!dicaSelecionada) return;
    try {
      if (!dicasLidas.includes(dicaSelecionada.id)) {
        await db.runAsync(
          "INSERT INTO mentor_dicas_lidas (id_dica) VALUES (?)",
          [dicaSelecionada.id],
        );
        await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
          "mentor",
          50,
        ]);

        const novasLidas = [...dicasLidas, dicaSelecionada.id];
        setDicasLidas(novasLidas);

        // CORREÇÃO: Troféu Épico com segurança
        if (novasLidas.length === 10) {
          const resultConq = await db.runAsync(
            "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
            ["leitura_mentor"],
          );
          if (resultConq.changes > 0) {
            await db.runAsync(
              "INSERT INTO xp_log (acao, pontos) VALUES (?, ?)",
              ["conquistas", 1000],
            );
            Alert.alert(
              "🏆 Troféu Épico!",
              "Mente Brilhante! Você leu as 10 Pílulas de Sabedoria! (+1000 XP)",
            );
          }
        }
      }
      setModalDicaVisivel(false);
      setDicaSelecionada(null);
    } catch (error) {
      console.error("Erro:", error);
    }
  };

  const carregarDicasLidas = async () => {
    try {
      await db.runAsync(`
        CREATE TABLE IF NOT EXISTS mentor_dicas_lidas (
          id_dica TEXT PRIMARY KEY,
          data_leitura TEXT DEFAULT (date('now', 'localtime'))
        )
      `);
      const lidasRes = await db.getAllAsync(
        "SELECT id_dica, data_leitura FROM mentor_dicas_lidas",
      );

      let dataCheck = new Date();
      dataCheck = new Date(
        dataCheck.getTime() - dataCheck.getTimezoneOffset() * 60000,
      );
      const hoje = dataCheck.toISOString().split("T")[0];

      const readIds = [];
      let readBeforeToday = 0;

      lidasRes.forEach((item) => {
        readIds.push(item.id_dica);
        const dataLeitura = item.data_leitura
          ? item.data_leitura.substring(0, 10)
          : "";
        if (dataLeitura !== hoje && dataLeitura !== "") {
          readBeforeToday++;
        }
      });

      // Avança a vitrine de 2 em 2 com base nos dias passados
      const paresLidosAntesDeHoje = Math.floor(readBeforeToday / 2);
      const startIndex = Math.min(
        paresLidosAntesDeHoje * 2,
        Math.max(0, DICIONARIO_DICAS.length - 2),
      );

      setDicasLidas(readIds);
      setDicasBaseIndex(startIndex);
    } catch (e) {
      console.error("Erro ao carregar dicas lidas:", e);
    }
  };

  const carregarAnaliseDeDados = async () => {
    try {
      const vendas = await db.getAllAsync(`
        SELECT hv.data_venda, p.nome_produto 
        FROM historico_vendas hv 
        LEFT JOIN produtos p ON hv.produto_id = p.id
      `);

      const contagemDias = [0, 0, 0, 0, 0, 0, 0];
      const relatorios = await db.getAllAsync(
        "SELECT data_registro, vendas_fechadas FROM relatorios_diarios",
      );

      vendas.forEach((v) => {
        const dataObj = new Date(v.data_venda + "T12:00:00");
        const diaSemana = dataObj.getDay();
        if (!isNaN(diaSemana)) contagemDias[diaSemana]++;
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
            ? `O seu estado emocional positivo tem impactado diretamente nas suas conversões. A sua taxa de conversão aumenta quando está feliz.`
            : `Você tem fechado mais vendas mesmo em dias difíceis. Isso mostra que a sua disciplina supera a sua motivação!`;
        setHumorInsight(texto);
      }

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
      setIniciativas(leadsRes[0].count);
    } catch (error) {
      console.error("Erro ao carregar análise: ", error);
    }
  };

  const abrirCartaDica = (dica) => {
    setDicaSelecionada(dica);
    setModalDicaVisivel(true);

    if (!dicasLidas.includes(dica.id)) {
      setTimerAtivo(3);
      timerRef.current = setInterval(() => {
        setTimerAtivo((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setTimerAtivo(0);
    }
  };

  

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

  const dicasDoDia = DICIONARIO_DICAS.slice(dicasBaseIndex, dicasBaseIndex + 2);
  const lidasHojeCount = dicasDoDia.filter((d) =>
    dicasLidas.includes(d.id),
  ).length;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Visão Estratégica</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* =========================================================
            PÍLULAS DE SABEDORIA (NOVA ESTÉTICA SOFT)
        ========================================================= */}
        <View style={styles.academyHeader}>
          <Ionicons
            name="sparkles"
            size={20}
            color="#0EA5E9"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.sectionLabelAcademy}>Pílulas de Sabedoria</Text>
        </View>

        <View style={styles.academySubHeader}>
          <Text style={styles.academySubText}>
            Pequenos insights para ler quando tiver um tempo livre.
          </Text>
        </View>

        <View style={styles.cardsRow}>
          {dicasDoDia.map((dica) => {
            const isLida = dicasLidas.includes(dica.id);

            return (
              <TouchableOpacity
                key={dica.id}
                style={[styles.dicaCard, !isLida && styles.dicaCardUnread]}
                onPress={() => abrirCartaDica(dica)}
                activeOpacity={0.8}
              >
                {!isLida ? (
                  <View style={styles.dicaConteudoSecreto}>
                    <View style={styles.iconGlowBox}>
                      <Ionicons name="bulb-outline" size={28} color="#38BDF8" />
                    </View>
                    <Text style={styles.dicaTituloSecreto}>
                      Revelar Insight
                    </Text>
                    <Text style={styles.xpSubText}>+50 XP ao ler</Text>
                  </View>
                ) : (
                  <View style={styles.dicaConteudoAberto}>
                    <View style={styles.dicaIconBox}>
                      <Ionicons name="bulb" size={18} color="#10B981" />
                    </View>
                    <Text style={styles.dicaTitulo} numberOfLines={2}>
                      {dica.titulo}
                    </Text>
                    <Text style={styles.dicaStatus}>Absorvido ✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {lidasHojeCount === 2 && (
          <View style={styles.successMessage}>
            <Ionicons
              name="planet-outline"
              size={18}
              color="#38BDF8"
              style={{ marginRight: 8 }}
            />
            <Text style={styles.successMessageText}>
              Você absorveu os insights de hoje. Novas ideias aguardam amanhã!
            </Text>
          </View>
        )}

        {/* =========================================================
            GRÁFICO
        ========================================================= */}
        <View style={[styles.chartCard, { marginTop: 12 }]}>
          <Text style={styles.chartCardTitle}>Curva de Fechamento</Text>
          <Text style={styles.chartCardSubtitle}>
            Volume de vendas por dia da semana
          </Text>

          <LineChart
            data={{
              labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
              datasets: [{ data: chartData }],
            }}
            width={width - 48}
            height={200}
            yAxisInterval={1}
            chartConfig={{
              ...chartConfig,
              formatYLabel: (yValue) => Math.round(yValue).toString(),
            }}
            bezier
            style={[styles.graphStyle, { marginLeft: -12 }]}
            withVerticalLines={false}
          />
        </View>

        {/* =========================================================
            KPIs
        ========================================================= */}
        <Text
          style={[
            styles.sectionLabel,
            { marginLeft: 4, marginTop: 4, marginBottom: 12 },
          ]}
        >
          Indicadores de Performance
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
            <Text style={styles.kpiLabel}>Média Diária</Text>
          </View>
        </View>

        {/* =========================================================
            MINDSET
        ========================================================= */}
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

      {/* =========================================================
          MODAL DE LEITURA
      ========================================================= */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalDicaVisivel}
        onRequestClose={() => setModalDicaVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />

            {dicaSelecionada && (
              <>
                <View style={styles.modalDicaHeader}>
                  <Ionicons
                    name="bulb-outline"
                    size={28}
                    color="#38BDF8"
                    style={{ marginRight: 12 }}
                  />
                  <Text style={styles.modalDicaTitle}>
                    {dicaSelecionada.titulo}
                  </Text>
                </View>

                <ScrollView style={{ maxHeight: 250, marginBottom: 20 }}>
                  <Text style={styles.modalDicaTexto}>
                    {dicaSelecionada.texto}
                  </Text>
                </ScrollView>

                <View style={styles.modalFonteBox}>
                  <Feather name="book-open" size={14} color="#94A3B8" />
                  <Text style={styles.modalFonteText}>
                    Fonte: {dicaSelecionada.fonte}
                  </Text>
                </View>

                {timerAtivo > 0 ? (
                  <View style={styles.btnDicaBloqueado}>
                    <Ionicons
                      name="hourglass-outline"
                      size={18}
                      color="#64748B"
                    />
                    <Text style={styles.btnDicaTextoBloqueado}>
                      Absorvendo... ({timerAtivo}s)
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.btnDicaLiberado}
                    onPress={coletarRecompensa}
                  >
                    <Ionicons name="sparkles" size={18} color="#0F172A" />
                    <Text style={styles.btnDicaTextoLiberado}>
                      {dicasLidas.includes(dicaSelecionada.id)
                        ? "Fechar"
                        : "Inspirador! (+50 XP)"}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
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
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#F8FAFC",
    letterSpacing: 0.5,
  },
  scrollContainer: { padding: 16, paddingBottom: 40 },

  // --- ACADEMIA DE VENDAS (SOFT UI) ---
  academyHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    marginLeft: 4,
  },
  sectionLabelAcademy: { color: "#F8FAFC", fontSize: 18, fontWeight: "800" },

  academySubHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    marginLeft: 4,
  },
  academySubText: { color: "#64748B", fontSize: 13, flex: 1 },

  cardsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  dicaCard: {
    flex: 1,
    height: 140,
    borderRadius: 16,
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    justifyContent: "center",
    marginHorizontal: 4,
  },

  dicaCardUnread: {
    backgroundColor: "#0B1120",
    borderColor: "rgba(14, 165, 233, 0.2)",
  },
  dicaConteudoSecreto: {
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  iconGlowBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(56, 189, 248, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  dicaTituloSecreto: {
    color: "#38BDF8",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 4,
  },
  xpSubText: { color: "#64748B", fontSize: 11, fontStyle: "italic" },

  dicaConteudoAberto: {
    padding: 16,
    justifyContent: "space-between",
    height: "100%",
  },
  dicaIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  dicaTitulo: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  dicaStatus: { color: "#10B981", fontSize: 11, fontWeight: "700" },

  successMessage: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(56, 189, 248, 0.08)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.2)",
  },
  successMessageText: {
    color: "#38BDF8",
    fontSize: 12,
    fontWeight: "500",
    flex: 1,
  },

  // --- GRÁFICOS E KPIS ---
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

  // --- MINDSET ---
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

  // --- MODAL DE DICAS ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.85)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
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

  modalDicaHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  modalDicaTitle: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "800",
    flex: 1,
  },
  modalDicaTexto: {
    color: "#E2E8F0",
    fontSize: 16,
    lineHeight: 26,
    letterSpacing: 0.3,
  },

  modalFonteBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: 12,
    borderRadius: 10,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  modalFonteText: {
    color: "#94A3B8",
    fontSize: 12,
    fontStyle: "italic",
    marginLeft: 8,
    flex: 1,
  },

  btnDicaBloqueado: {
    flexDirection: "row",
    backgroundColor: "#334155",
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDicaTextoBloqueado: {
    color: "#94A3B8",
    fontWeight: "700",
    fontSize: 15,
    marginLeft: 8,
  },

  btnDicaLiberado: {
    flexDirection: "row",
    backgroundColor: "#38BDF8",
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#38BDF8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  btnDicaTextoLiberado: {
    color: "#0F172A",
    fontWeight: "800",
    fontSize: 15,
    marginLeft: 8,
  },
});
