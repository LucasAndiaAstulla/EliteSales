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

  // Estados Visuais e de Configuração
  const [isFinanceVisible, setIsFinanceVisible] = useState(true);
  const [motorConfigurado, setMotorConfigurado] = useState(false);

  // Perfil e Vendas Base
  const [perfilNome, setPerfilNome] = useState("Consultor Elite");
  const [produtoPrincipal, setProdutoPrincipal] = useState(null);
  const [vendasHoje, setVendasHoje] = useState(0);

  // Metas e Barra de Progresso
  const [metaAtiva, setMetaAtiva] = useState(null);
  const [proximaMetaPonteiro, setProximaMetaPonteiro] = useState(null); // Guardado para o Motor de XP
  const [progressoMeta, setProgressoMeta] = useState(0);
  const [totalVendasAcumuladas, setTotalVendasAcumuladas] = useState(0);

  // Estados Financeiros do Motor de Cálculo
  const [financasAtual, setFinancasAtual] = useState(0);
  const [financasProjecao, setFinancasProjecao] = useState(0);
  const [faltaProxMeta, setFaltaProxMeta] = useState(0);
  const [ganhoProxMeta, setGanhoProxMeta] = useState(0);
  const [modoUsuario, setModoUsuario] = useState("comissionado");

  // Estados de Gamificação (NOVO)
  const [totalXP, setTotalXP] = useState(0);
  const [xpDetalhado, setXpDetalhado] = useState({
    vendas: 0,
    leads: 0,
    metas: 0,
    conquistas: 0,
  });
  const [conquistasDesbloqueadas, setConquistasDesbloqueadas] = useState([]);

  useFocusEffect(
    useCallback(() => {
      carregarDadosDoDashboard();
    }, []),
  );

  const carregarDadosDoDashboard = async () => {
    try {
      // 1. DADOS DE PERFIL E MOTOR FINANCEIRO
      const configRes = await db.getAllAsync(
        "SELECT nome_usuario, tipo_perfil, motor_financeiro FROM configuracoes LIMIT 1",
      );
      let tipoPerfilFin = "comissionado";
      let motorInfo = null;
      let isConfigurado = false;

      if (configRes.length > 0) {
        if (configRes[0].nome_usuario) setPerfilNome(configRes[0].nome_usuario);
        if (configRes[0].tipo_perfil) tipoPerfilFin = configRes[0].tipo_perfil;

        if (configRes[0].motor_financeiro) {
          try {
            motorInfo = JSON.parse(configRes[0].motor_financeiro);
            if (
              motorInfo &&
              Object.keys(motorInfo).length > 0 &&
              motorInfo.tipo
            ) {
              isConfigurado = true;
            }
          } catch (e) {}
        }
      }
      setMotorConfigurado(isConfigurado);

      // 2. BUSCAR PRODUTO PRINCIPAL
      const prodRes = await db.getAllAsync(
        "SELECT * FROM produtos WHERE is_main = 1 LIMIT 1",
      );
      let prodId = null;
      if (prodRes.length > 0) {
        setProdutoPrincipal(prodRes[0]);
        prodId = prodRes[0].id;
      }

      // 3. CONTAR VENDAS DIÁRIAS E GERAIS
      const hoje = new Date().toISOString().split("T")[0];
      let queryVendasHoje = `SELECT COUNT(*) as count FROM historico_vendas WHERE data_venda = '${hoje}'`;
      if (prodId)
        queryVendasHoje = `SELECT COUNT(*) as count FROM historico_vendas WHERE data_venda = '${hoje}' AND produto_id = ${prodId}`;
      const vendasHojeRes = await db.getAllAsync(queryVendasHoje);
      setVendasHoje(vendasHojeRes[0].count);

      const totalVendasRes = await db.getAllAsync(`
        SELECT COUNT(hv.id) as count 
        FROM historico_vendas hv
        INNER JOIN produtos p ON hv.produto_id = p.id
        WHERE p.conta_para_meta = 1
      `);
      const vendasTotais = totalVendasRes[0].count;
      setTotalVendasAcumuladas(vendasTotais);

      // 4. MOTOR DE PROGRESSÃO DE METAS
      const metasRes = await db.getAllAsync(
        "SELECT * FROM metas WHERE is_active = 1 ORDER BY vendas_requeridas ASC",
      );
      let proxMetaObj = null;

      if (metasRes.length > 0) {
        let metaAtual = metasRes[metasRes.length - 1];
        for (let i = 0; i < metasRes.length; i++) {
          if (vendasTotais >= metasRes[i].vendas_requeridas) {
            // bateu a meta, continua
          } else {
            metaAtual = metasRes[i];
            proxMetaObj = metasRes[i];
            break;
          }
        }
        setMetaAtiva(metaAtual);
        setProximaMetaPonteiro(proxMetaObj);
        let porcentagem = (vendasTotais / metaAtual.vendas_requeridas) * 100;
        if (porcentagem > 100) porcentagem = 100;
        setProgressoMeta(porcentagem);
      } else {
        setMetaAtiva(null);
        setProximaMetaPonteiro(null);
        setProgressoMeta(0);
      }

      // 5. INTELIGÊNCIA FINANCEIRA
      let atualFin = 0;
      let projecaoFin = 0;
      let faltaVendasFin = 0;
      let ganhoProxMetaFin = 0;

      if (isConfigurado && metasRes.length > 0) {
        const faturamentoRes = await db.getAllAsync(
          "SELECT SUM(valor_venda) as total_vendido FROM historico_vendas",
        );
        let faturamentoReal = faturamentoRes[0].total_vendido || 0;

        const tipoComissao = motorInfo.tipo || "1";
        const precoNum = parseFloat(motorInfo.preco?.replace(",", ".")) || 0;

        if (faturamentoReal === 0 && vendasTotais > 0)
          faturamentoReal = vendasTotais * precoNum;

        const ultimaMetaObj = metasRes[metasRes.length - 1];
        const ultimaMeta = ultimaMetaObj.vendas_requeridas;
        const ticketMedio =
          vendasTotais > 0 ? faturamentoReal / vendasTotais : precoNum;
        const projecaoFaturamento = ultimaMeta * ticketMedio;

        let metasBatidas = 0;
        for (let i = 0; i < metasRes.length; i++) {
          if (vendasTotais >= metasRes[i].vendas_requeridas) metasBatidas++;
        }

        const valFixoNum = parseFloat(motorInfo.fixo?.replace(",", ".")) || 0;
        const valPercentNum =
          parseFloat(motorInfo.percentual?.replace(",", ".")) || 0;
        const valCustoNum = parseFloat(motorInfo.custo?.replace(",", ".")) || 0;
        const valBonusNum = parseFloat(motorInfo.bonus?.replace(",", ".")) || 0;
        const numInteg = parseInt(motorInfo.integrantes) || 1;

        if (tipoPerfilFin === "autonomo") {
          atualFin = (precoNum - valCustoNum) * vendasTotais;
          projecaoFin = (precoNum - valCustoNum) * ultimaMeta;
          const metaAlvo = proxMetaObj
            ? proxMetaObj.vendas_requeridas
            : ultimaMeta;
          ganhoProxMetaFin = (precoNum - valCustoNum) * metaAlvo;
        } else {
          switch (tipoComissao) {
            case "1":
              atualFin = faturamentoReal * (valPercentNum / 100);
              projecaoFin = projecaoFaturamento * (valPercentNum / 100);
              const fatAlvo1 = proxMetaObj
                ? proxMetaObj.vendas_requeridas * ticketMedio
                : projecaoFaturamento;
              ganhoProxMetaFin = fatAlvo1 * (valPercentNum / 100);
              break;
            case "2":
            case "3":
              atualFin = vendasTotais * valFixoNum;
              projecaoFin = ultimaMeta * valFixoNum;
              ganhoProxMetaFin =
                (proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta) *
                valFixoNum;
              break;
            case "4":
              const percentUsado =
                metasBatidas > 0 ? valBonusNum : valPercentNum;
              atualFin = faturamentoReal * (percentUsado / 100);
              projecaoFin = projecaoFaturamento * (valBonusNum / 100);
              const fatAlvo4 = proxMetaObj
                ? proxMetaObj.vendas_requeridas * ticketMedio
                : projecaoFaturamento;
              ganhoProxMetaFin = fatAlvo4 * (valBonusNum / 100);
              break;
            case "5":
              const valorUsado = metasBatidas > 0 ? valBonusNum : valFixoNum;
              atualFin = vendasTotais * valorUsado;
              projecaoFin = ultimaMeta * valBonusNum;
              ganhoProxMetaFin =
                (proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta) *
                valBonusNum;
              break;
            case "6":
              atualFin = vendasTotais * valFixoNum + metasBatidas * valBonusNum;
              projecaoFin =
                ultimaMeta * valFixoNum + metasRes.length * valBonusNum;
              ganhoProxMetaFin =
                (proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta) *
                  valFixoNum +
                (metasBatidas + 1) * valBonusNum;
              break;
            case "7":
              const lucroAtual = faturamentoReal - valCustoNum * vendasTotais;
              atualFin =
                lucroAtual > 0 ? lucroAtual * (valPercentNum / 100) : 0;
              const lucroProj = projecaoFaturamento - valCustoNum * ultimaMeta;
              projecaoFin =
                lucroProj > 0 ? lucroProj * (valPercentNum / 100) : 0;
              const faturamentoProx =
                (proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta) *
                ticketMedio;
              const lucroProx =
                faturamentoProx -
                valCustoNum *
                  (proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta);
              ganhoProxMetaFin =
                lucroProx > 0 ? lucroProx * (valPercentNum / 100) : 0;
              break;
            case "8":
              atualFin = (vendasTotais * valFixoNum) / numInteg;
              projecaoFin = (ultimaMeta * valFixoNum) / numInteg;
              ganhoProxMetaFin =
                ((proxMetaObj ? proxMetaObj.vendas_requeridas : ultimaMeta) *
                  valFixoNum) /
                numInteg;
              break;
          }
        }
        faltaVendasFin = proxMetaObj
          ? proxMetaObj.vendas_requeridas - vendasTotais
          : 0;
      }

      setFinancasAtual(atualFin);
      setFinancasProjecao(projecaoFin);
      setFaltaProxMeta(faltaVendasFin);
      setGanhoProxMeta(ganhoProxMetaFin);
      setModoUsuario(tipoPerfilFin);

      // 6. DADOS DE GAMIFICAÇÃO (XP e CONQUISTAS)
      const xpRes = await db.getAllAsync(
        "SELECT acao, SUM(pontos) as total FROM xp_log GROUP BY acao",
      );
      let sumXP = 0;
      let categoriasXp = { vendas: 0, leads: 0, metas: 0, conquistas: 0 };

      xpRes.forEach((item) => {
        sumXP += item.total;
        if (categoriasXp[item.acao] !== undefined)
          categoriasXp[item.acao] = item.total;
      });
      setTotalXP(Math.max(0, sumXP));
      setXpDetalhado(categoriasXp);

      const conqRes = await db.getAllAsync(
        "SELECT codigo_trofeu FROM conquistas",
      );
      setConquistasDesbloqueadas(conqRes.map((c) => c.codigo_trofeu));
    } catch (error) {
      console.error("Erro ao carregar Dashboard:", error);
    }
  };

  // Motor Dinâmico de Registro de Venda e Geração de XP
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

      // 1. Registar a Venda
      await db.runAsync(
        "INSERT INTO historico_vendas (produto_id, valor_venda, comissao_ganha, data_venda) VALUES (?, ?, ?, ?)",
        [produtoPrincipal.id, produtoPrincipal.valor_base, 0, hoje],
      );

      // 2. Dar XP de Venda (+50 XP)
      await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
        "vendas",
        50,
      ]);

      // 3. Verificar Conquista "Primeira Venda"
      if (totalVendasAcumuladas === 0) {
        const resultPrimeira = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["primeira_venda"],
        );
        if (resultPrimeira.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "conquistas",
            200,
          ]);
          Alert.alert(
            "🏆 Conquista Desbloqueada!",
            "Fez a sua primeira venda e ganhou +200 XP bónus!",
          );
        }
      }

      // 4. Verificar se Bateu uma Meta (e dar Conquista de Meta)
      const novasVendasTotais = totalVendasAcumuladas + 1;
      if (
        proximaMetaPonteiro &&
        novasVendasTotais >= proximaMetaPonteiro.vendas_requeridas
      ) {
        const resultMeta = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          [`meta_batida_${proximaMetaPonteiro.id}`],
        );
        if (resultMeta.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "metas",
            1000,
          ]);
          Alert.alert(
            "🔥 Meta Batida!",
            `Alcançou a meta "${proximaMetaPonteiro.nome_meta}" e ganhou +1000 XP!`,
          );
        }
      }

      // Recarrega todos os estados para atualizar gráficos e barras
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
        // Remover a venda
        await db.runAsync("DELETE FROM historico_vendas WHERE id = ?", [
          ultimaVenda[0].id,
        ]);
        // Remover XP de penalização (para evitar exploit)
        await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
          "vendas",
          -50,
        ]);
        carregarDadosDoDashboard();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const dataFormatada = new Date().toLocaleDateString("pt-BR");

  // Cálculos de Nível Gamificados (1000 XP por Nível)
  const nivelAtual = Math.floor(totalXP / 1000) + 1;
  const xpParaProximoNivel = nivelAtual * 1000;
  const xpProgressoBarra = ((totalXP % 1000) / 1000) * 100;

  // Lógica Visual das Conquistas (Base Array)
  const baseConquistas = [
    {
      id: "primeira_venda",
      titulo: "Primeira Venda",
      icone: "bolt",
      cor: "#F59E0B",
    },
    {
      id: "meta_batida",
      titulo: "Meta Atingida",
      icone: "trophy",
      cor: "#10B981",
    },
    {
      id: "10_leads",
      titulo: "Líder em Leads",
      icone: "bullseye",
      cor: "#0EA5E9",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>EliteSales</Text>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/settings")}
          >
            <Ionicons name="settings-outline" size={22} color="#F8FAFC" />
          </TouchableOpacity>
        </View>

        {/* PERFIL E RESUMO DE VENDAS */}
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
                    Nível {nivelAtual}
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

          {/* CARD DE VENDAS RÁPIDAS */}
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
              + 50 XP por venda
            </Text>
          </View>
        </View>

        {/* CONQUISTAS DINÂMICAS */}
        <Text style={styles.sectionTitle}>Conquistas e Troféus</Text>
        <TouchableOpacity
          style={[styles.card, styles.achievementsRow]}
          onPress={() => router.push("/achievements")}
          activeOpacity={0.8}
        >
          {baseConquistas.map((item, index) => {
            // Verifica se a conquista foi desbloqueada (ou se tem qualquer meta batida para a segunda)
            const isUnlocked =
              conquistasDesbloqueadas.includes(item.id) ||
              (item.id === "meta_batida" &&
                conquistasDesbloqueadas.some((c) =>
                  c.startsWith("meta_batida"),
                ));

            return (
              <View
                key={index}
                style={[
                  styles.achievementItem,
                  !isUnlocked && { opacity: 0.4 },
                ]}
              >
                <View
                  style={[
                    styles.achievementIconCircle,
                    isUnlocked
                      ? { backgroundColor: `${item.cor}20` }
                      : { backgroundColor: "#334155" },
                  ]}
                >
                  {isUnlocked ? (
                    <FontAwesome5
                      name={item.icone}
                      size={16}
                      color={item.cor}
                    />
                  ) : (
                    <Feather name="lock" size={16} color="#94A3B8" />
                  )}
                </View>
                <Text style={styles.achievementLabel}>{item.titulo}</Text>
              </View>
            );
          })}
        </TouchableOpacity>

        {/* PROGRESSO DE XP (LENDO DO BANCO) */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Evolução de Carreira (XP)</Text>
            <View style={styles.xpBadge}>
              <Text style={styles.xpBadgeText}>Nível {nivelAtual}</Text>
            </View>
          </View>
          <View style={styles.xpGrid}>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Leads Gerados</Text>
              <Text style={styles.xpItemValue}>{xpDetalhado.leads} pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Metas Batidas</Text>
              <Text style={styles.xpItemValue}>{xpDetalhado.metas} pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Vendas (Fechos)</Text>
              <Text style={styles.xpItemValue}>{xpDetalhado.vendas} pt</Text>
            </View>
            <View style={styles.xpGridItem}>
              <Text style={styles.xpItemLabel}>Troféus Bónus</Text>
              <Text style={styles.xpItemValue}>
                {xpDetalhado.conquistas} pt
              </Text>
            </View>
          </View>
          <View style={[styles.progressSection, { marginTop: 12 }]}>
            <View style={styles.progressInfo}>
              <Text style={styles.progressLabel}>
                Progresso para o Nível {nivelAtual + 1}
              </Text>
              <Text style={styles.progressValueText}>
                {totalXP} / {xpParaProximoNivel} XP
              </Text>
            </View>
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${xpProgressoBarra}%`, backgroundColor: "#0EA5E9" },
                ]}
              />
            </View>
          </View>
        </View>

        {/* CÁLCULO FINANCEIRO REAL-TIME */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/finance")}
          activeOpacity={0.8}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              {modoUsuario === "autonomo"
                ? "Lucro Líquido Real"
                : "Cálculo de Comissões"}
            </Text>
            {motorConfigurado && (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setIsFinanceVisible(!isFinanceVisible);
                }}
              >
                <Feather
                  name={isFinanceVisible ? "eye" : "eye-off"}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            )}
          </View>

          {motorConfigurado ? (
            <View style={styles.financeContentRow}>
              <View style={styles.financeMainValues}>
                <Text style={styles.financeLabel}>Ganhando agora</Text>
                <Text style={styles.financeValueMain}>
                  {isFinanceVisible
                    ? `R$ ${financasAtual.toFixed(2).replace(".", ",")}`
                    : "R$ ••••••"}
                </Text>
                <Text style={[styles.financeLabel, { marginTop: 12 }]}>
                  Projeção final do mês
                </Text>
                <Text style={styles.financeValueSecondary}>
                  {isFinanceVisible
                    ? `R$ ${financasProjecao.toFixed(2).replace(".", ",")}`
                    : "R$ ••••••"}
                </Text>
              </View>
              <View style={styles.financeMilestoneCard}>
                <Text style={styles.milestoneCount}>
                  {faltaProxMeta > 0 ? `+${faltaProxMeta}` : "✓"}
                </Text>
                <Text style={styles.milestoneText}>
                  {faltaProxMeta > 0 ? "vendas para atingir" : "Todas batidas"}
                </Text>
                <Text style={styles.milestoneHighlight}>
                  {isFinanceVisible
                    ? faltaProxMeta > 0
                      ? `R$ ${ganhoProxMeta.toFixed(2).replace(".", ",")}`
                      : "Máximo!"
                    : "R$ •••"}
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ paddingVertical: 20, alignItems: "center" }}>
              <Ionicons
                name="calculator-outline"
                size={36}
                color="#F59E0B"
                style={{ marginBottom: 10 }}
              />
              <Text
                style={{
                  color: "#F59E0B",
                  fontSize: 16,
                  fontWeight: "700",
                  marginBottom: 6,
                }}
              >
                Motor Não Configurado
              </Text>
              <Text
                style={{
                  color: "#94A3B8",
                  fontSize: 13,
                  textAlign: "center",
                  paddingHorizontal: 20,
                }}
              >
                Toque aqui para definir as suas regras de comissão e ver o
                dinheiro a crescer a cada venda.
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* RODAPÉ DE NAVEGAÇÃO */}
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
