import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Platform,
  StatusBar,
  Image,
  Animated,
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

const { width } = Dimensions.get("window");
const db = SQLite.openDatabaseSync("elitesales.db");

// MAPEAMENTO DAS SUAS IMAGENS PNG LOCAIS
const TODAS_CONQUISTAS = [
  {
    id: "primeira_venda",
    titulo: "O Primeiro Passo",
    desc: "Realizou a sua primeira venda. Bem-vindo à jornada de sucesso!",
    cor: "#10B981",
    raridade: "COMUM",
    imagem: require("../../assets/images/trofeuUm.png"),
  },
  {
    id: "primeiro_relatorio",
    titulo: "O Estrategista",
    desc: "Analisou o seu primeiro Relatório Diário e planejou o dia.",
    cor: "#10B981",
    raridade: "COMUM",
    imagem: require("../../assets/images/trofeuDois.png"),
  },
  {
    id: "motor_configurado",
    titulo: "Lobo de Wall Street",
    desc: "Assumiu o controle e configurou o seu Motor Financeiro.",
    cor: "#10B981",
    raridade: "COMUM",
    imagem: require("../../assets/images/trofeuTres.png"),
  },
  {
    id: "meta_batida",
    titulo: "Batedor de Metas",
    desc: "Alcançou o topo absoluto de todas as suas metas de vendas.",
    cor: "#0EA5E9",
    raridade: "RARO",
    imagem: require("../../assets/images/trofeuQuatro.png"),
  },
  {
    id: "maquina_leads",
    titulo: "Máquina de Leads",
    desc: "Adicionou 15 prospectos ao seu CRM de Vendas.",
    cor: "#0EA5E9",
    raridade: "RARO",
    imagem: require("../../assets/images/trofeuCinco.png"),
  },
  {
    id: "leitura_mentor",
    titulo: "Mente Brilhante",
    desc: "Absorveu todo o conhecimento base do Mentor (Leu as 10 Dicas).",
    cor: "#8B5CF6",
    raridade: "ÉPICO",
    imagem: require("../../assets/images/trofeuSeis.png"),
  },
  {
    id: "maratonista",
    titulo: "Maratonista",
    desc: "Manteve uma ofensiva implacável de 7 dias de vendas seguidas.",
    cor: "#8B5CF6",
    raridade: "ÉPICO",
    imagem: require("../../assets/images/trofeuSete.png"),
  },
  {
    id: "tubarao",
    titulo: "O Tubarão",
    desc: "Fechou uma venda premium de altíssimo valor (Acima de R$ 5.000).",
    cor: "#F59E0B",
    raridade: "LENDÁRIO",
    imagem: require("../../assets/images/trofeuOito.png"),
  },
  {
    id: "veterano",
    titulo: "Veterano de Elite",
    desc: "Alcançou a patente máxima de Experiência (Elite Sales).",
    cor: "#F59E0B",
    raridade: "LENDÁRIO",
    imagem: require("../../assets/images/trofeuNove.png"),
  },
];

const TrofeuFlutuante = ({ isUnlocked, conquista, aoClicar }) => {
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isUnlocked) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -8,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    }
  }, [isUnlocked]);

  return (
    <TouchableOpacity
      style={styles.pedestalContainer}
      activeOpacity={0.8}
      onPress={aoClicar}
    >
      <Animated.View
        style={[
          styles.trophyImageWrapper,
          isUnlocked && { transform: [{ translateY: floatAnim }] },
        ]}
      >
        {isUnlocked && (
          <View
            style={[styles.glowBehind, { backgroundColor: conquista.cor }]}
          />
        )}
        <Image
          source={conquista.imagem}
          style={[styles.trophyImage, !isUnlocked && styles.trophySilhouette]}
          resizeMode="contain"
        />
      </Animated.View>

      <View style={styles.pedestalBase}>
        <View style={styles.pedestalTop} />
        <View style={styles.pedestalMiddle} />
        {isUnlocked && (
          <View
            style={[
              styles.pedestalLight,
              { backgroundColor: conquista.cor, shadowColor: conquista.cor },
            ]}
          />
        )}
      </View>

      {isUnlocked ? (
        <View style={styles.tagUnlocked}>
          <Text style={styles.tagText} numberOfLines={1}>
            {conquista.titulo}
          </Text>
        </View>
      ) : (
        <View style={styles.tagLocked}>
          <Feather
            name="lock"
            size={10}
            color="#64748B"
            style={{ marginRight: 4 }}
          />
          <Text style={styles.tagTextLocked}>Secreto</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

export default function AchievementsScreen() {
  const router = useRouter();
  const [totalXP, setTotalXP] = useState(0);
  const [conquistasDesbloqueadas, setConquistasDesbloqueadas] = useState({});
  const [trofeuInspecionado, setTrofeuInspecionado] = useState(null);

  useFocusEffect(
    useCallback(() => {
      carregarDadosGamificacao();
    }, []),
  );

  const carregarDadosGamificacao = async () => {
    try {
      const xpRes = await db.getAllAsync(
        "SELECT SUM(pontos) as total FROM xp_log",
      );
      setTotalXP(Math.max(0, xpRes[0].total || 0));

      const conqRes = await db.getAllAsync(
        "SELECT codigo_trofeu, data_desbloqueio FROM conquistas",
      );
      let mapa = {};
      conqRes.forEach((c) => {
        if (c.codigo_trofeu) mapa[c.codigo_trofeu] = c.data_desbloqueio;
      });
      setConquistasDesbloqueadas(mapa);
    } catch (e) {
      console.error("Erro Conquistas:", e);
    }
  };

  const totalDesbloqueadas = Object.keys(conquistasDesbloqueadas).length;
  const progresso = (totalDesbloqueadas / TODAS_CONQUISTAS.length) * 100;
  const formatarData = (iso) => {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("pt-BR");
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
        <View style={styles.collectionProgress}>
          <View style={styles.collectionHeader}>
            <Text style={styles.collectionLabel}>Progresso da Coleção</Text>
            <Text style={styles.collectionValue}>
              {totalDesbloqueadas} / {TODAS_CONQUISTAS.length}
            </Text>
          </View>
          <View style={styles.progressBarBackground}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(progresso, 100)}%` },
              ]}
            />
          </View>
        </View>

        <View style={styles.shelfGrid}>
          {TODAS_CONQUISTAS.map((conquista) => {
            const isUnlocked =
              conquistasDesbloqueadas[conquista.id] !== undefined;
            return (
              <TrofeuFlutuante
                key={conquista.id}
                conquista={conquista}
                isUnlocked={isUnlocked}
                aoClicar={() =>
                  setTrofeuInspecionado({
                    ...conquista,
                    isUnlocked,
                    data: conquistasDesbloqueadas[conquista.id],
                  })
                }
              />
            );
          })}
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent={true}
        visible={trofeuInspecionado !== null}
        onRequestClose={() => setTrofeuInspecionado(null)}
      >
        <View style={styles.modalOverlay}>
          {trofeuInspecionado && (
            <View
              style={[
                styles.inspectCard,
                trofeuInspecionado.isUnlocked && {
                  borderColor: trofeuInspecionado.cor,
                  shadowColor: trofeuInspecionado.cor,
                },
              ]}
            >
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setTrofeuInspecionado(null)}
              >
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>

              <View style={styles.inspectImageContainer}>
                {trofeuInspecionado.isUnlocked && (
                  <View
                    style={[
                      styles.inspectGlow,
                      { backgroundColor: trofeuInspecionado.cor },
                    ]}
                  />
                )}
                <Image
                  source={trofeuInspecionado.imagem}
                  style={[
                    styles.inspectImage,
                    !trofeuInspecionado.isUnlocked && styles.trophySilhouette,
                  ]}
                  resizeMode="contain"
                />
              </View>

              {trofeuInspecionado.isUnlocked ? (
                <>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: `${trofeuInspecionado.cor}15`,
                        borderColor: `${trofeuInspecionado.cor}50`,
                      },
                    ]}
                  >
                    <Ionicons
                      name="star"
                      size={12}
                      color={trofeuInspecionado.cor}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.badgeText,
                        { color: trofeuInspecionado.cor },
                      ]}
                    >
                      {trofeuInspecionado.raridade}
                    </Text>
                  </View>
                  <Text style={styles.inspectTitle}>
                    {trofeuInspecionado.titulo}
                  </Text>
                  <Text style={styles.inspectDesc}>
                    {trofeuInspecionado.desc}
                  </Text>

                  <View style={styles.separator} />

                  <View style={styles.dateBox}>
                    <Ionicons
                      name="calendar-outline"
                      size={16}
                      color="#94A3B8"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.dateText}>
                      Conquistado em:{" "}
                      <Text style={{ color: "#F8FAFC", fontWeight: "700" }}>
                        {formatarData(trofeuInspecionado.data)}
                      </Text>
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: "#0B1120", borderColor: "#334155" },
                    ]}
                  >
                    <Feather
                      name="lock"
                      size={12}
                      color="#64748B"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.badgeText, { color: "#64748B" }]}>
                      BLOQUEADO
                    </Text>
                  </View>
                  <Text style={styles.inspectTitleLocked}>
                    Troféu Desconhecido
                  </Text>
                  <Text style={styles.inspectDescLocked}>
                    Continue a usar o aplicativo, a bater metas e a evoluir para
                    revelar os segredos desta conquista.
                  </Text>
                </>
              )}
            </View>
          )}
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
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#F8FAFC" },
  scrollContainer: { padding: 16, paddingBottom: 40 },

  collectionProgress: {
    marginBottom: 30,
    backgroundColor: "#1E293B",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  collectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  collectionLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  collectionValue: { color: "#10B981", fontSize: 13, fontWeight: "800" },
  progressBarBackground: {
    height: 6,
    backgroundColor: "#334155",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#10B981",
    borderRadius: 3,
  },

  shelfGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginTop: 10,
  },

  pedestalContainer: {
    width: (width - 48) / 3,
    alignItems: "center",
    marginBottom: 35,
  },

  trophyImageWrapper: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    marginBottom: -15,
  },
  trophyImage: { width: 70, height: 70, zIndex: 2 },
  trophySilhouette: { tintColor: "#070C14", opacity: 0.95 },

  glowBehind: {
    position: "absolute",
    width: 50,
    height: 50,
    borderRadius: 25,
    opacity: 0.35,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },

  pedestalBase: {
    width: 80,
    height: 25,
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 1,
  },
  pedestalTop: {
    width: 70,
    height: 20,
    backgroundColor: "#1E293B",
    borderRadius: 35,
    transform: [{ scaleY: 0.4 }],
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    zIndex: 2,
  },
  pedestalMiddle: {
    position: "absolute",
    bottom: 5,
    width: 66,
    height: 15,
    backgroundColor: "#0F172A",
    borderRadius: 33,
    transform: [{ scaleY: 0.4 }],
    zIndex: 1,
  },
  pedestalLight: {
    position: "absolute",
    top: 5,
    width: 50,
    height: 6,
    borderRadius: 3,
    opacity: 0.6,
    transform: [{ scaleY: 0.4 }],
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
    zIndex: 3,
  },

  tagUnlocked: {
    backgroundColor: "#1E293B",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    maxWidth: "100%",
  },
  tagText: {
    color: "#F8FAFC",
    fontSize: 9,
    fontWeight: "800",
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  tagLocked: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0B1120",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.02)",
  },
  tagTextLocked: {
    color: "#475569",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  inspectCard: {
    width: "100%",
    backgroundColor: "#1E293B",
    borderRadius: 24,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 15,
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
  },

  inspectImageContainer: {
    width: 160,
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    marginTop: 10,
  },
  inspectImage: { width: 140, height: 140, zIndex: 2 },
  inspectGlow: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.25,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 50,
    elevation: 20,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  inspectTitle: {
    color: "#F8FAFC",
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 12,
  },
  inspectDesc: {
    color: "#94A3B8",
    fontSize: 15,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },

  inspectTitleLocked: {
    color: "#64748B",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 12,
  },
  inspectDescLocked: {
    color: "#475569",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 10,
  },

  separator: {
    width: "40%",
    height: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    marginBottom: 20,
  },

  dateBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F172A",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  dateText: { color: "#94A3B8", fontSize: 13, fontWeight: "500" },
});
