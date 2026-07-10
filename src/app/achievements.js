// Tela nativa do Expo (React Native) - Sala de Troféus
import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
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

// Dicionário de todas as conquistas possíveis no jogo
const TODAS_CONQUISTAS = [
  {
    id: "primeira_venda",
    titulo: "Primeiro Sangue",
    desc: "Realizou a sua primeira venda registada no aplicativo.",
    icone: "bolt",
    cor: "#F59E0B",
  },
  {
    id: "meta_batida",
    titulo: "Batedor de Metas",
    desc: "Alcançou 100% de uma meta de vendas configurada.",
    icone: "trophy",
    cor: "#10B981",
  },
  {
    id: "10_leads",
    titulo: "Máquina de Leads",
    desc: "Adicionou os seus primeiros prospectos no CRM.",
    icone: "bullseye",
    cor: "#0EA5E9",
  },
  {
    id: "primeiro_relatorio",
    titulo: "Estrategista",
    desc: "Fechou o dia e enviou o primeiro Relatório Diário.",
    icone: "chess-knight",
    cor: "#8B5CF6",
  },
  {
    id: "motor_configurado",
    titulo: "Lobo de Wall Street",
    desc: "Configurou o Motor Financeiro de Comissões.",
    icone: "chart-line",
    cor: "#14B8A6",
  },
  {
    id: "veterano",
    titulo: "Veterano de Elite",
    desc: "Alcançou o Nível 10 de Experiência (XP).",
    icone: "medal",
    cor: "#EF4444",
  },
];

export default function AchievementsScreen() {
  const router = useRouter();

  const [totalXP, setTotalXP] = useState(0);
  const [conquistasDesbloqueadas, setConquistasDesbloqueadas] = useState({});

  useFocusEffect(
    useCallback(() => {
      carregarDadosGamificacao();
    }, []),
  );

  const carregarDadosGamificacao = async () => {
    try {
      // 1. CARREGAR XP PARA O CABEÇALHO
      const xpRes = await db.getAllAsync(
        "SELECT SUM(pontos) as total FROM xp_log",
      );
      const sumXP = xpRes[0].total || 0;
      setTotalXP(Math.max(0, sumXP));

      // 2. CARREGAR CONQUISTAS DESBLOQUEADAS
      const conqRes = await db.getAllAsync(
        "SELECT codigo_trofeu, data_desbloqueio FROM conquistas",
      );

      let mapaConquistas = {};
      conqRes.forEach((c) => {
        // Agrupa as metas batidas (meta_batida_1, meta_batida_2) sob o mesmo ID base para a galeria
        if (c.codigo_trofeu && c.codigo_trofeu.startsWith("meta_batida")) {
          mapaConquistas["meta_batida"] = c.data_desbloqueio;
        } else if (c.codigo_trofeu) {
          mapaConquistas[c.codigo_trofeu] = c.data_desbloqueio;
        }
      });

      // Lógicas extras de desbloqueio "Silencioso" que dependem de estado:
      // Se configurou o motor, ganha o troféu Lobo de Wall Street
      const configRes = await db.getAllAsync(
        "SELECT motor_financeiro FROM configuracoes LIMIT 1",
      );
      if (
        configRes.length > 0 &&
        configRes[0].motor_financeiro &&
        configRes[0].motor_financeiro !== "{}"
      ) {
        if (!mapaConquistas["motor_configurado"]) {
          await db.runAsync(
            "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
            ["motor_configurado"],
          );
          mapaConquistas["motor_configurado"] = new Date().toISOString();
        }
      }

      // Se enviou o primeiro relatório
      const relatoriosRes = await db.getAllAsync(
        "SELECT COUNT(*) as qtd FROM relatorios_diarios",
      );
      if (
        relatoriosRes.length > 0 &&
        relatoriosRes[0].qtd > 0 &&
        !mapaConquistas["primeiro_relatorio"]
      ) {
        await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["primeiro_relatorio"],
        );
        mapaConquistas["primeiro_relatorio"] = new Date().toISOString();
      }

      setConquistasDesbloqueadas(mapaConquistas);
    } catch (error) {
      console.error("Erro ao carregar Conquistas:", error);
    }
  };

  // Cálculos de Nível e Progresso
  const nivelAtual = Math.floor(totalXP / 1000) + 1;
  const totalDesbloqueadas = Object.keys(conquistasDesbloqueadas).length;
  const progressoColecao = (totalDesbloqueadas / TODAS_CONQUISTAS.length) * 100;

  // Função para formatar a data de desbloqueio
  const formatarData = (dataIso) => {
    if (!dataIso) return "";
    try {
      const data = new Date(dataIso);
      return data.toLocaleDateString("pt-BR");
    } catch {
      return "";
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
        <Text style={styles.headerTitle}>Sala de Troféus</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* RESUMO DO PERFIL GAMIFICADO */}
        <View style={styles.profileCard}>
          <View style={styles.profileHeader}>
            <View style={styles.avatarCircle}>
              <MaterialCommunityIcons
                name="sword-cross"
                size={32}
                color="#F59E0B"
              />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.levelText}>Nível {nivelAtual}</Text>
              <Text style={styles.xpText}>{totalXP} XP Acumulados</Text>
            </View>
          </View>

          <View style={styles.collectionProgress}>
            <View style={styles.collectionHeader}>
              <Text style={styles.collectionLabel}>Coleção de Troféus</Text>
              <Text style={styles.collectionValue}>
                {totalDesbloqueadas} de {TODAS_CONQUISTAS.length}
              </Text>
            </View>
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.min(progressoColecao, 100)}%` },
                ]}
              />
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Galeria de Conquistas</Text>

        {/* GRID DE TROFÉUS */}
        <View style={styles.gridContainer}>
          {TODAS_CONQUISTAS.map((conquista, index) => {
            const isUnlocked =
              conquistasDesbloqueadas[conquista.id] !== undefined;
            const dataDesbloqueio = isUnlocked
              ? formatarData(conquistasDesbloqueadas[conquista.id])
              : null;

            return (
              <View
                key={index}
                style={[
                  styles.trophyCard,
                  !isUnlocked && styles.trophyCardLocked,
                ]}
              >
                {/* ÍCONE DO TROFÉU */}
                <View
                  style={[
                    styles.iconContainer,
                    isUnlocked
                      ? {
                          backgroundColor: `${conquista.cor}20`,
                          borderColor: `${conquista.cor}50`,
                        }
                      : styles.iconContainerLocked,
                  ]}
                >
                  {isUnlocked ? (
                    <FontAwesome5
                      name={conquista.icone}
                      size={28}
                      color={conquista.cor}
                    />
                  ) : (
                    <Feather name="lock" size={28} color="#475569" />
                  )}
                </View>

                {/* TEXTOS */}
                <Text
                  style={[styles.trophyTitle, !isUnlocked && styles.textLocked]}
                  numberOfLines={1}
                >
                  {isUnlocked ? conquista.titulo : "Bloqueado"}
                </Text>

                <Text style={styles.trophyDesc} numberOfLines={3}>
                  {conquista.desc}
                </Text>

                {/* DATA DE DESBLOQUEIO (SE HOUVER) */}
                <View style={styles.dateContainer}>
                  {isUnlocked ? (
                    <Text style={styles.dateText}>
                      Desbloqueado em {dataDesbloqueio}
                    </Text>
                  ) : (
                    <Text style={styles.dateTextLocked}>
                      Continue a vender!
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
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

  // CARD DE PERFIL (RESUMO DE XP)
  profileCard: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#F59E0B",
  },
  profileInfo: { marginLeft: 16 },
  levelText: { color: "#F8FAFC", fontSize: 24, fontWeight: "800" },
  xpText: { color: "#0EA5E9", fontSize: 14, fontWeight: "600", marginTop: 2 },

  collectionProgress: { marginTop: 4 },
  collectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  collectionLabel: { color: "#94A3B8", fontSize: 13, fontWeight: "500" },
  collectionValue: { color: "#10B981", fontSize: 13, fontWeight: "700" },
  progressBarBackground: {
    height: 10,
    backgroundColor: "#334155",
    borderRadius: 5,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#10B981",
    borderRadius: 5,
  },

  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 16,
    marginLeft: 4,
  },

  // GRID DE TROFÉUS
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  trophyCard: {
    width: (width - 44) / 2,
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
  },
  trophyCardLocked: {
    backgroundColor: "#0B1120",
    borderColor: "rgba(255, 255, 255, 0.02)",
    opacity: 0.8,
  },

  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1,
  },
  iconContainerLocked: { backgroundColor: "#1E293B", borderColor: "#334155" },

  trophyTitle: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
  },
  textLocked: { color: "#64748B" },
  trophyDesc: {
    color: "#94A3B8",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
    height: 48,
  }, // Height fixo para alinhar os cards

  dateContainer: {
    marginTop: 12,
    width: "100%",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
  },
  dateText: { color: "#10B981", fontSize: 10, fontWeight: "600" },
  dateTextLocked: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "500",
    fontStyle: "italic",
  },
});
