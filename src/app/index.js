import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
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

const { width } = Dimensions.get("window");
const db = SQLite.openDatabaseSync("elitesales.db");

export default function HomeScreen() {
  const router = useRouter();

  const [isFinanceVisible, setIsFinanceVisible] = useState(true);
  const [perfilNome, setPerfilNome] = useState("Consultor Elite");
  const [produtoPrincipal, setProdutoPrincipal] = useState(null);
  const [vendasHoje, setVendasHoje] = useState(0);

  const [metaAtiva, setMetaAtiva] = useState(null);
  const [progressoMeta, setProgressoMeta] = useState(0);
  const [totalVendasAcumuladas, setTotalVendasAcumuladas] = useState(0);

  useFocusEffect(
    useCallback(() => {
      carregarDadosDoDashboard();
    }, []),
  );

  const carregarDadosDoDashboard = async () => {
    try {
      const configRes = await db.getAllAsync(
        "SELECT nome_usuario FROM configuracoes LIMIT 1",
      );
      if (configRes.length > 0 && configRes[0].nome_usuario)
        setPerfilNome(configRes[0].nome_usuario);

      const prodRes = await db.getAllAsync(
        "SELECT * FROM produtos WHERE is_main = 1 LIMIT 1",
      );
      let prodId = null;
      if (prodRes.length > 0) {
        setProdutoPrincipal(prodRes[0]);
        prodId = prodRes[0].id;
      }

      const hoje = new Date().toISOString().split("T")[0];
      let queryVendasHoje = `SELECT COUNT(*) as count FROM historico_vendas WHERE data_venda = '${hoje}'`;
      if (prodId)
        queryVendasHoje = `SELECT COUNT(*) as count FROM historico_vendas WHERE data_venda = '${hoje}' AND produto_id = ${prodId}`;
      const vendasHojeRes = await db.getAllAsync(queryVendasHoje);
      setVendasHoje(vendasHojeRes[0].count);

      const metasRes = await db.getAllAsync(
        "SELECT * FROM metas WHERE is_active = 1 ORDER BY vendas_requeridas ASC",
      );

      // NOVA LÓGICA: SÓ CONTA PARA A META OS PRODUTOS QUE TÊM A FLAG = 1
      const totalVendasRes = await db.getAllAsync(`
        SELECT COUNT(hv.id) as count 
        FROM historico_vendas hv
        INNER JOIN produtos p ON hv.produto_id = p.id
        WHERE p.conta_para_meta = 1
      `);
      const vendasTotais = totalVendasRes[0].count;
      setTotalVendasAcumuladas(vendasTotais);

      if (metasRes.length > 0) {
        let metaAtual = metasRes[metasRes.length - 1];
        for (let i = 0; i < metasRes.length; i++) {
          if (vendasTotais < metasRes[i].vendas_requeridas) {
            metaAtual = metasRes[i];
            break;
          }
        }

        setMetaAtiva(metaAtual);

        let porcentagem = (vendasTotais / metaAtual.vendas_requeridas) * 100;
        if (porcentagem > 100) porcentagem = 100;
        setProgressoMeta(porcentagem);
      } else {
        setMetaAtiva(null);
        setProgressoMeta(0);
      }
    } catch (error) {
      console.error("Erro ao carregar Dashboard:", error);
    }
  };

  const registrarVendaRapida = async () => {
    if (!produtoPrincipal) {
      Alert.alert(
        "Atenção",
        "Defina um 'Produto Principal' nas Configurações.",
      );
      return;
    }
    try {
      const hoje = new Date().toISOString().split("T")[0];
      await db.runAsync(
        "INSERT INTO historico_vendas (produto_id, valor_venda, comissao_ganha, data_venda) VALUES (?, ?, ?, ?)",
        [
          produtoPrincipal.id,
          produtoPrincipal.valor_base,
          produtoPrincipal.valor_base *
            (produtoPrincipal.porcentagem_comissao / 100),
          hoje,
        ],
      );
      carregarDadosDoDashboard();
    } catch (error) {
      console.error(error);
    }
  };

  const removerUltimaVendaHoje = async () => {
    if (vendasHoje <= 0) return;
    try {
      const hoje = new Date().toISOString().split("T")[0];
      const ultimaVenda = await db.getAllAsync(
        `SELECT id FROM historico_vendas WHERE data_venda = '${hoje}' AND produto_id = ${produtoPrincipal.id} ORDER BY id DESC LIMIT 1`,
      );
      if (ultimaVenda.length > 0) {
        await db.runAsync("DELETE FROM historico_vendas WHERE id = ?", [
          ultimaVenda[0].id,
        ]);
        carregarDadosDoDashboard();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const dataFormatada = new Date().toLocaleDateString("pt-BR");

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>EliteSales</Text>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/settings")}
          >
            <Ionicons name="settings-outline" size={22} color="#F8FAFC" />
          </TouchableOpacity>
        </View>

        <View style={styles.row}>
          <View style={[styles.card, styles.profileCard]}>
            <View>
              <Text style={styles.dateText}>{dataFormatada}</Text>
              <Text style={styles.userName} numberOfLines={1}>
                {perfilNome}
              </Text>

              <View style={styles.tagContainer}>
                <View
                  style={[
                    styles.tag,
                    { backgroundColor: "rgba(148, 163, 184, 0.12)" },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="medal"
                    size={12}
                    color="#94A3B8"
                  />
                  <Text
                    style={[styles.tagText, { color: "#94A3B8" }]}
                    numberOfLines={1}
                  >
                    Em Progresso
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressInfo}>
                <Text style={styles.progressLabel} numberOfLines={1}>
                  {metaAtiva ? metaAtiva.nome_meta : "Configure uma meta"}
                </Text>
                <View style={styles.progressValueRow}>
                  {metaAtiva ? (
                    <Text style={styles.progressValueText}>
                      {totalVendasAcumuladas}/{metaAtiva.vendas_requeridas}{" "}
                    </Text>
                  ) : (
                    <Text style={styles.progressValueText}>0/0 </Text>
                  )}
                  {progressoMeta >= 100 && (
                    <FontAwesome5 name="fire" size={11} color="#EF4444" />
                  )}
                </View>
              </View>
              <View style={styles.progressBarBackground}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${progressoMeta}%`, backgroundColor: "#10B981" },
                  ]}
                />
              </View>
            </View>
          </View>

          <View style={[styles.card, styles.salesCard]}>
            <Text style={styles.salesLabel} numberOfLines={1}>
              {produtoPrincipal ? produtoPrincipal.nome_produto : "Vendas hoje"}
            </Text>
            <View style={styles.stepperContainer}>
              <TouchableOpacity
                style={styles.stepperButton}
                onPress={removerUltimaVendaHoje}
              >
                <Ionicons name="remove" size={18} color="#94A3B8" />
              </TouchableOpacity>
              <Text style={styles.salesCount}>{vendasHoje}</Text>
              <TouchableOpacity
                style={[styles.stepperButton, styles.stepperButtonAdd]}
                onPress={registrarVendaRapida}
              >
                <Ionicons name="add" size={18} color="#10B981" />
              </TouchableOpacity>
            </View>
            <Text style={styles.salesTarget} numberOfLines={1}>
              Destaque Principal
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Conquistas Ativas</Text>
        <View style={[styles.card, styles.achievementsRow]}>
          <View style={styles.achievementItem}>
            <View
              style={[
                styles.achievementIconCircle,
                { backgroundColor: "rgba(245, 158, 11, 0.12)" },
              ]}
            >
              <FontAwesome5 name="bolt" size={16} color="#F59E0B" />
            </View>
            <Text style={styles.achievementLabel}>Melhor que ontem</Text>
          </View>
          <View style={styles.achievementItem}>
            <View
              style={[
                styles.achievementIconCircle,
                { backgroundColor: "rgba(16, 185, 129, 0.12)" },
              ]}
            >
              <FontAwesome5 name="trophy" size={16} color="#10B981" />
            </View>
            <Text style={styles.achievementLabel}>Todas as metas</Text>
          </View>
          <View style={styles.achievementItem}>
            <View
              style={[
                styles.achievementIconCircle,
                { backgroundColor: "rgba(14, 165, 233, 0.12)" },
              ]}
            >
              <FontAwesome5 name="bullseye" size={15} color="#0EA5E9" />
            </View>
            <Text style={styles.achievementLabel}>Líder em Leads</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Progresso de XP</Text>
            <View style={styles.xpBadge}>
              <Text style={styles.xpBadgeText}>Nível 12</Text>
            </View>
          </View>
          <View style={styles.xpGrid}>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Leads</Text>
              <Text style={styles.xpItemValue}>+200 pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Metas</Text>
              <Text style={styles.xpItemValue}>+1000 pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Vendas</Text>
              <Text style={styles.xpItemValue}>+500 pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Conquistas</Text>
              <Text style={styles.xpItemValue}>+2000 pt</Text>
            </View>
          </View>
          <View style={[styles.progressSection, { marginTop: 12 }]}>
            <View style={styles.progressInfo}>
              <Text style={styles.progressLabel}>Recompensa do Nível</Text>
              <Text style={styles.progressValueText}>1000 / 2000 XP</Text>
            </View>
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: "50%", backgroundColor: "#0EA5E9" },
                ]}
              />
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.card /*aqui*/ } onPress={() => router.push("/finance")} >
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Cálculo Financeiro</Text>
            <TouchableOpacity
              onPress={() => setIsFinanceVisible(!isFinanceVisible)}
            >
              <Feather
                name={isFinanceVisible ? "eye" : "eye-off"}
                size={20}
                color="#94A3B8"
              />
            </TouchableOpacity>
          </View>
          <View style={styles.financeContentRow}>
            <View style={styles.financeMainValues}>
              <Text style={styles.financeLabel}>Ganhando agora</Text>
              <Text style={styles.financeValueMain}>
                {isFinanceVisible ? "R$ 0,00" : "R$ ••••••"}
              </Text>
              <Text style={[styles.financeLabel, { marginTop: 12 }]}>
                Projeção final do mês
              </Text>
              <Text style={styles.financeValueSecondary}>
                {isFinanceVisible ? "R$ 0,00" : "R$ ••••••"}
              </Text>
            </View>
            <View style={styles.financeMilestoneCard}>
              <Text style={styles.milestoneCount}>+2</Text>
              <Text style={styles.milestoneText}>vendas para ganhar</Text>
              <Text style={styles.milestoneHighlight}>
                {isFinanceVisible ? "R$ 450,00" : "R$ •••"}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push("/report")}
          >
            <View style={styles.actionIconWrapper}>
              <Ionicons
                name="document-text-outline"
                size={22}
                color="#F8FAFC"
              />
            </View>
            <Text style={styles.actionButtonText}>Relatório{"\n"}Diário</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push("/performance")}
          >
            <View style={styles.actionIconWrapper}>
              <Ionicons name="bar-chart-outline" size={22} color="#F8FAFC" />
            </View>
            <Text style={styles.actionButtonText}>Ver{"\n"}Desempenho</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonPrimary]}
            onPress={() => router.push("/prospects")}
          >
            <View style={styles.actionIconWrapperPrimary}>
              <Ionicons name="people" size={26} color="#0F172A" />
            </View>
            <Text
              style={[
                styles.actionButtonText,
                { color: "#10B981", fontWeight: "700" },
              ]}
            >
              Gestão{"\n"}Leads
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F172A" },
  scrollContainer: { padding: 16, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#F8FAFC",
    letterSpacing: 0.5,
  },
  iconButton: {
    padding: 8,
    backgroundColor: "#1E293B",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 16,
  },
  profileCard: {
    flex: 1,
    marginRight: 12,
    justifyContent: "space-between",
    marginBottom: 0,
  },
  salesCard: {
    width: 140,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
  },
  dateText: {
    color: "#0EA5E9",
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  userName: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
    marginVertical: 4,
  },
  tagContainer: { flexDirection: "row", marginVertical: 4 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 6,
    overflow: "hidden",
  },
  tagText: { fontSize: 10, fontWeight: "600", marginLeft: 4 },
  progressSection: { marginTop: 12 },
  progressInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  progressLabel: { color: "#94A3B8", fontSize: 12, flex: 1, marginRight: 5 },
  progressValueRow: { flexDirection: "row", alignItems: "center" },
  progressValueText: { color: "#F8FAFC", fontSize: 12, fontWeight: "600" },
  progressBarBackground: {
    height: 8,
    backgroundColor: "#334155",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: { height: "100%", borderRadius: 4 },
  salesLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginVertical: 8,
    paddingHorizontal: 4,
  },
  stepperButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(248, 250, 252, 0.05)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
  },
  stepperButtonAdd: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.2)",
  },
  salesCount: { color: "#F8FAFC", fontSize: 38, fontWeight: "700" },
  salesTarget: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
  },
  sectionTitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
    marginLeft: 4,
  },
  achievementsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 14,
  },
  achievementItem: { alignItems: "center", width: (width - 64) / 3 },
  achievementIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  achievementLabel: {
    color: "#F8FAFC",
    fontSize: 11,
    textAlign: "center",
    fontWeight: "500",
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },
  xpBadge: {
    backgroundColor: "rgba(14, 165, 233, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  xpBadgeText: { color: "#0EA5E9", fontSize: 11, fontWeight: "600" },
  xpGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "rgba(15, 23, 42, 0.3)",
    borderRadius: 14,
    padding: 12,
  },
  xpGridItem: {
    width: "48%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  xpItemLabel: { color: "#94A3B8", fontSize: 13 },
  xpItemValue: { color: "#F8FAFC", fontSize: 13, fontWeight: "600" },
  financeContentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  financeMainValues: { flex: 1 },
  financeLabel: { color: "#94A3B8", fontSize: 12 },
  financeValueMain: {
    color: "#10B981",
    fontSize: 26,
    fontWeight: "700",
    marginTop: 2,
  },
  financeValueSecondary: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "600",
    marginTop: 2,
  },
  financeMilestoneCard: {
    backgroundColor: "rgba(16, 185, 129, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.15)",
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    width: 115,
  },
  milestoneCount: { color: "#10B981", fontSize: 26, fontWeight: "700" },
  milestoneText: {
    color: "#94A3B8",
    fontSize: 10,
    textAlign: "center",
    marginVertical: 2,
  },
  milestoneHighlight: { color: "#F8FAFC", fontSize: 13, fontWeight: "600" },
  actionButtonsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  actionButton: {
    backgroundColor: "#1E293B",
    width: "31%",
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
  },
  actionButtonPrimary: {
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    borderColor: "rgba(16, 185, 129, 0.2)",
  },
  actionIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(248, 250, 252, 0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  actionIconWrapperPrimary: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  actionButtonText: {
    color: "#F8FAFC",
    fontSize: 11,
    textAlign: "center",
    fontWeight: "600",
    lineHeight: 14,
  },
});
