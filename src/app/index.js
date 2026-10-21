import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Alert,
  Platform,
  StatusBar,
  Modal,
  Animated,
  TouchableWithoutFeedback,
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

const PATENTES = [
  {
    nivel: 1,
    xpMax: 1000,
    titulo: "Agente Tático",
    cor: "#94A3B8",
    icone: "shield-alt",
  },
  {
    nivel: 2,
    xpMax: 2500,
    titulo: "Estrategista",
    cor: "#0EA5E9",
    icone: "chess-knight",
  },
  {
    nivel: 3,
    xpMax: 5000,
    titulo: "Closer Consistente",
    cor: "#8B5CF6",
    icone: "handshake",
  },
  {
    nivel: 4,
    xpMax: 10000,
    titulo: "Máquina de Vendas",
    cor: "#EF4444",
    icone: "fire",
  },
  {
    nivel: 5,
    xpMax: 25000,
    titulo: "Top Performer",
    cor: "#F59E0B",
    icone: "star",
  },
  {
    nivel: 6,
    xpMax: 999999,
    titulo: "Elite Sales",
    cor: "#10B981",
    icone: "crown",
  },
];

const obterPatente = (xp) => {
  for (let p of PATENTES) {
    if (xp < p.xpMax) return p;
  }
  return PATENTES[PATENTES.length - 1];
};

export default function HomeScreen() {
  const router = useRouter();

  const [isFinanceVisible, setIsFinanceVisible] = useState(true);
  const [motorConfigurado, setMotorConfigurado] = useState(false);
  const [perfilNome, setPerfilNome] = useState("Consultor Elite");
  const [produtoPrincipal, setProdutoPrincipal] = useState(null);
  const [vendasHoje, setVendasHoje] = useState(0);

  const [metaAtiva, setMetaAtiva] = useState(null);
  const [proximaMetaPonteiro, setProximaMetaPonteiro] = useState(null);
  const [progressoMeta, setProgressoMeta] = useState(0);
  const [totalVendasCiclo, setTotalVendasCiclo] = useState(0);

  const [financasAtual, setFinancasAtual] = useState(0);
  const [financasProjecao, setFinancasProjecao] = useState(0);
  const [comissaoHoje, setComissaoHoje] = useState(0);
  const [faltaProxMeta, setFaltaProxMeta] = useState(0);
  const [modoUsuario, setModoUsuario] = useState("comissionado");

  const [totalXP, setTotalXP] = useState(0);
  const [patenteAtual, setPatenteAtual] = useState(PATENTES[0]);
  const [progressoBarraXP, setProgressoBarraXP] = useState(0);
  const [xpDetalhado, setXpDetalhado] = useState({
    vendas: 0,
    leads: 0,
    metas: 0,
    conquistas: 0,
  });
  const [conquistasDesbloqueadas, setConquistasDesbloqueadas] = useState([]);
  const [ofensiva, setOfensiva] = useState(0);

  const [modalXpVisivel, setModalXpVisivel] = useState(false);
  const [modalCicloVisivel, setModalCicloVisivel] = useState(false);
  const [dadosFechamento, setDadosFechamento] = useState({
    vendas: 0,
    comissao: 0,
    melhorProduto: "Nenhum",
  });
  const [dataInicioCicloGlobal, setDataInicioCicloGlobal] = useState("");

  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (modalCicloVisivel) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      scaleAnim.setValue(0.8);
    }
  }, [modalCicloVisivel]);

  useFocusEffect(
    useCallback(() => {
      carregarDadosDoDashboard();
    }, []),
  );

  const getCalculoFinanceiro = (
    vendasTotal,
    faturamentoTotal,
    motorConfig,
    listaMetas,
    vendasDia,
    faturamentoDia,
  ) => {
    let atualFin = 0;
    let projecaoFin = 0;
    let comissaoDia = 0;

    if (!motorConfig || !motorConfig.tipo)
      return { atualFin, projecaoFin, comissaoDia };

    const usaSalario = motorConfig.usaSalario || false;
    const usaAcelerador = motorConfig.usaAcelerador || false;
    const valSalarioNum = usaSalario
      ? parseFloat(String(motorConfig.salario).replace(",", ".")) || 0
      : 0;

    let valBaseNum = 0;
    if (motorConfig.tipo === "1")
      valBaseNum =
        parseFloat(String(motorConfig.percentual).replace(",", ".")) || 0;
    else if (motorConfig.tipo === "2")
      valBaseNum = parseFloat(String(motorConfig.fixo).replace(",", ".")) || 0;
    else if (motorConfig.tipo === "3") {
      const percInput = parseFloat(
        String(motorConfig.percentual).replace(",", "."),
      );
      valBaseNum = isNaN(percInput) ? 100 : percInput;
    }

    let metaAtualObj = null;
    for (let i = 0; i < listaMetas.length; i++) {
      if (vendasTotal >= listaMetas[i].vendas_requeridas)
        metaAtualObj = listaMetas[i];
    }

    let taxaAtual = valBaseNum;
    if (
      usaAcelerador &&
      metaAtualObj &&
      motorConfig.valoresMetas &&
      motorConfig.valoresMetas[metaAtualObj.id]
    ) {
      taxaAtual =
        parseFloat(
          String(motorConfig.valoresMetas[metaAtualObj.id]).replace(",", "."),
        ) || valBaseNum;
    }

    const ultimaMetaObj =
      listaMetas.length > 0
        ? listaMetas[listaMetas.length - 1]
        : { vendas_requeridas: 1 };
    const ultimaMetaNum = ultimaMetaObj.vendas_requeridas;

    let taxaProjecao = valBaseNum;
    if (
      usaAcelerador &&
      ultimaMetaObj &&
      motorConfig.valoresMetas &&
      motorConfig.valoresMetas[ultimaMetaObj.id]
    ) {
      taxaProjecao =
        parseFloat(
          String(motorConfig.valoresMetas[ultimaMetaObj.id]).replace(",", "."),
        ) || valBaseNum;
    }

    const ticketMedio = vendasTotal > 0 ? faturamentoTotal / vendasTotal : 0;
    const projecaoFaturamento = ultimaMetaNum * ticketMedio;

    atualFin = valSalarioNum;
    projecaoFin = valSalarioNum;

    if (motorConfig.tipo === "1") {
      atualFin += faturamentoTotal * (taxaAtual / 100);
      projecaoFin += projecaoFaturamento * (taxaProjecao / 100);
      comissaoDia = faturamentoDia * (taxaAtual / 100);
    } else if (motorConfig.tipo === "2") {
      atualFin += vendasTotal * taxaAtual;
      projecaoFin += ultimaMetaNum * taxaProjecao;
      comissaoDia = vendasDia * taxaAtual;
    } else if (motorConfig.tipo === "3") {
      const valCustoVenda =
        parseFloat(String(motorConfig.custo).replace(",", ".")) || 0;
      const valCustoFixoMensal =
        parseFloat(String(motorConfig.custosFixos).replace(",", ".")) || 0;

      const lucroAtual =
        faturamentoTotal - valCustoVenda * vendasTotal - valCustoFixoMensal;
      atualFin += lucroAtual > 0 ? lucroAtual * (taxaAtual / 100) : 0;
      const lucroProj =
        projecaoFaturamento -
        valCustoVenda * ultimaMetaNum -
        valCustoFixoMensal;
      projecaoFin += lucroProj > 0 ? lucroProj * (taxaProjecao / 100) : 0;

      const lucroDia = faturamentoDia - valCustoVenda * vendasDia;
      comissaoDia = lucroDia > 0 ? lucroDia * (taxaAtual / 100) : 0;
    }

    return { atualFin, projecaoFin, comissaoDia };
  };

  const carregarDadosDoDashboard = async () => {
    try {
      const hojeDate = new Date();
      const hojeISO = hojeDate.toISOString().split("T")[0];

      const configRes = await db.getAllAsync(
        "SELECT nome_usuario, tipo_perfil, motor_financeiro, dias_ciclo, data_inicio_ciclo FROM configuracoes LIMIT 1",
      );

      let tipoPerfilFin = "comissionado";
      let motorInfo = null;
      let isConfigurado = false;
      let dataInicioFiltragem = hojeISO;
      let diasCiclo = 30;

      if (configRes.length > 0) {
        if (configRes[0].nome_usuario) setPerfilNome(configRes[0].nome_usuario);
        if (configRes[0].tipo_perfil) tipoPerfilFin = configRes[0].tipo_perfil;

        diasCiclo = configRes[0].dias_ciclo || 30;
        const dataInicio = configRes[0].data_inicio_ciclo || hojeISO;
        setDataInicioCicloGlobal(dataInicio);
        dataInicioFiltragem = dataInicio;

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

      const metasRes = await db.getAllAsync(
        "SELECT * FROM metas WHERE is_active = 1 ORDER BY vendas_requeridas ASC",
      );
      const prodRes = await db.getAllAsync(
        "SELECT * FROM produtos WHERE is_main = 1 LIMIT 1",
      );

      let prodPrincipalAtivo = null;
      if (prodRes.length > 0) {
        setProdutoPrincipal(prodRes[0]);
        prodPrincipalAtivo = prodRes[0];
      }

      const inicioDataObj = new Date(dataInicioFiltragem);
      const diffTempo = Math.abs(hojeDate - inicioDataObj);
      const diffDias = Math.ceil(diffTempo / (1000 * 60 * 60 * 24));

      if (diffDias >= diasCiclo && dataInicioFiltragem !== hojeISO) {
        const stats = await db.getAllAsync(
          `SELECT COUNT(*) as total_vendas, SUM(valor_venda) as total_faturamento FROM historico_vendas WHERE data_venda >= '${dataInicioFiltragem}'`,
        );
        const vndsCiclo = stats[0]?.total_vendas || 0;
        let faturamentoRealObj = stats[0]?.total_faturamento || 0;
        const pBaseObj =
          parseFloat(
            String(prodPrincipalAtivo?.valor_base || 0).replace(",", "."),
          ) || 0;
        if (faturamentoRealObj === 0 && vndsCiclo > 0)
          faturamentoRealObj = vndsCiclo * pBaseObj;

        const { atualFin } = getCalculoFinanceiro(
          vndsCiclo,
          faturamentoRealObj,
          motorInfo,
          metasRes,
          0,
          0,
        );
        await processarFechamentoCiclo(
          dataInicioFiltragem,
          diasCiclo,
          vndsCiclo,
          atualFin,
        );
        return;
      }

      let queryHoje = `SELECT COUNT(*) as qtd, SUM(valor_venda) as faturamento FROM historico_vendas WHERE data_venda = '${hojeISO}'`;
      if (prodPrincipalAtivo)
        queryHoje += ` AND produto_id = ${prodPrincipalAtivo.id}`;
      const hojeRes = await db.getAllAsync(queryHoje);
      const vHoje = hojeRes[0].qtd || 0;
      let fatHoje = hojeRes[0].faturamento || 0;
      setVendasHoje(vHoje);

      const totalVendasRes = await db.getAllAsync(`
        SELECT COUNT(hv.id) as count, SUM(valor_venda) as faturamento 
        FROM historico_vendas hv 
        INNER JOIN produtos p ON hv.produto_id = p.id 
        WHERE p.conta_para_meta = 1 AND hv.data_venda >= '${dataInicioFiltragem}'
      `);

      const vCiclo = totalVendasRes[0].count || 0;
      let fatCiclo = totalVendasRes[0].faturamento || 0;
      setTotalVendasCiclo(vCiclo);

      const pBase =
        parseFloat(
          String(prodPrincipalAtivo?.valor_base || 0).replace(",", "."),
        ) || 0;
      if (fatCiclo === 0 && vCiclo > 0) fatCiclo = vCiclo * pBase;
      if (fatHoje === 0 && vHoje > 0) fatHoje = vHoje * pBase;

      const resultFinancas = getCalculoFinanceiro(
        vCiclo,
        fatCiclo,
        motorInfo,
        metasRes,
        vHoje,
        fatHoje,
      );

      setFinancasAtual(Math.max(0, resultFinancas.atualFin));
      setFinancasProjecao(Math.max(0, resultFinancas.projecaoFin));
      setComissaoHoje(Math.max(0, resultFinancas.comissaoDia));
      setModoUsuario(tipoPerfilFin);

      let proxMetaObj = null;
      let metaAtual = null;

      if (metasRes.length > 0) {
        metaAtual = metasRes[metasRes.length - 1];
        for (let i = 0; i < metasRes.length; i++) {
          if (vCiclo < metasRes[i].vendas_requeridas) {
            metaAtual = metasRes[i];
            proxMetaObj = metasRes[i];
            break;
          }
        }
        setMetaAtiva(metaAtual);
        setProximaMetaPonteiro(proxMetaObj);
        let pct = (vCiclo / metaAtual.vendas_requeridas) * 100;
        setProgressoMeta(pct > 100 ? 100 : pct);
        setFaltaProxMeta(
          proxMetaObj ? proxMetaObj.vendas_requeridas - vCiclo : 0,
        );

        const ultimaMeta = metasRes[metasRes.length - 1];
        if (vCiclo >= ultimaMeta.vendas_requeridas && vCiclo > 0) {
          const resM = await db.runAsync(
            "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
            ["meta_batida"],
          );
          if (resM.changes > 0) {
            await db.runAsync(
              "INSERT INTO xp_log (acao, pontos) VALUES (?, ?)",
              ["conquistas", 800],
            );
          }
        }
      } else {
        setMetaAtiva(null);
        setProximaMetaPonteiro(null);
        setProgressoMeta(0);
        setFaltaProxMeta(0);
      }

      const historicoDatasRes = await db.getAllAsync(
        `SELECT DISTINCT data_venda FROM historico_vendas ORDER BY data_venda DESC LIMIT 30`,
      );
      let streak = 0;
      let dataCheck = new Date();
      dataCheck = new Date(
        dataCheck.getTime() - dataCheck.getTimezoneOffset() * 60000,
      );
      const ontem = new Date(dataCheck);
      ontem.setDate(ontem.getDate() - 1);

      const hojeStr = dataCheck.toISOString().split("T")[0];
      const ontemStr = ontem.toISOString().split("T")[0];
      const datasVendidas = historicoDatasRes.map((row) => row.data_venda);

      if (datasVendidas.includes(hojeStr) || datasVendidas.includes(ontemStr)) {
        let diaCorrente = datasVendidas.includes(hojeStr)
          ? new Date(dataCheck)
          : ontem;
        for (let i = 0; i < datasVendidas.length; i++) {
          if (datasVendidas.includes(diaCorrente.toISOString().split("T")[0])) {
            streak++;
            diaCorrente.setDate(diaCorrente.getDate() - 1);
          } else {
            break;
          }
        }
      }
      setOfensiva(streak);

      if (streak >= 7) {
        const resMaratona = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["maratonista"],
        );
        if (resMaratona.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "conquistas",
            1000,
          ]);
        }
      }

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

      const xpSeguro = Math.max(0, sumXP);
      setTotalXP(xpSeguro);
      setXpDetalhado(categoriasXp);

      const patente = obterPatente(xpSeguro);
      setPatenteAtual(patente);

      let xpMinimo = patente.nivel > 1 ? PATENTES[patente.nivel - 2].xpMax : 0;
      const xpNecessario = patente.xpMax - xpMinimo;
      const xpFeitoNesteNivel = xpSeguro - xpMinimo;
      setProgressoBarraXP((xpFeitoNesteNivel / xpNecessario) * 100);

      if (xpSeguro >= 25000) {
        const resV = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["veterano"],
        );
      }

      const conqRes = await db.getAllAsync(
        "SELECT codigo_trofeu FROM conquistas",
      );
      setConquistasDesbloqueadas(conqRes.map((c) => c.codigo_trofeu));
    } catch (error) {
      console.error(error);
    }
  };

  const processarFechamentoCiclo = async (
    dataInicio,
    diasCiclo,
    vndsCiclo,
    atualFin,
  ) => {
    setDadosFechamento({
      vendas: vndsCiclo,
      comissao: atualFin,
      melhorProduto: "Vendas Diversas",
    });
    setModalCicloVisivel(true);
  };

  const iniciarNovoCiclo = async () => {
    try {
      const hoje = new Date().toISOString().split("T")[0];
      await db.runAsync(
        `INSERT INTO historico_ciclos (total_vendas, total_comissao, dias_ciclo) VALUES (?, ?, ?)`,
        [dadosFechamento.vendas, dadosFechamento.comissao, 30],
      );
      await db.runAsync(
        `UPDATE configuracoes SET data_inicio_ciclo = '${hoje}' WHERE id = 1`,
      );
      setModalCicloVisivel(false);
      setDataInicioCicloGlobal(hoje);
      carregarDadosDoDashboard();
    } catch (e) {
      console.error(e);
    }
  };

  const registrarVendaRapida = async () => {
    if (!produtoPrincipal) {
      Alert.alert("Atenção", "Defina um Produto Principal nas Configurações.");
      return;
    }
    try {
      const hoje = new Date().toISOString().split("T")[0];
      await db.runAsync(
        "INSERT INTO historico_vendas (produto_id, valor_venda, comissao_ganha, data_venda) VALUES (?, ?, ?, ?)",
        [produtoPrincipal.id, produtoPrincipal.valor_base, 0, hoje],
      );
      await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
        "vendas",
        150,
      ]);

      if (totalVendasCiclo === 0 && totalXP === 0) {
        const res = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["primeira_venda"],
        );
        if (res.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "conquistas",
            300,
          ]);
        }
      }

      if (produtoPrincipal.valor_base >= 5000) {
        const resT = await db.runAsync(
          "INSERT OR IGNORE INTO conquistas (codigo_trofeu) VALUES (?)",
          ["tubarao"],
        );
        if (resT.changes > 0) {
          await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
            "conquistas",
            1500,
          ]);
        }
      }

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
        await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
          "vendas",
          -150,
        ]);
        carregarDadosDoDashboard();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const baseConquistas = [
    {
      id: "primeira_venda",
      titulo: "O Primeiro Passo",
      icone: "bolt",
      cor: "#10B981",
    }, // Verde (Comum)
    {
      id: "meta_batida",
      titulo: "Batedor de Metas",
      icone: "trophy",
      cor: "#0EA5E9",
    }, // Azul (Raro)
    {
      id: "maquina_leads",
      titulo: "Máquina de Leads",
      icone: "bullseye",
      cor: "#0EA5E9",
    }, // Azul (Raro)
  ];

  const hojeFormatado = new Date().toLocaleDateString("pt-BR");

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>EliteSales</Text>
            <Text style={styles.headerDate}>{hojeFormatado}</Text>
          </View>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/settings")}
          >
            <Ionicons name="settings-outline" size={22} color="#F8FAFC" />
          </TouchableOpacity>
        </View>

        {/* CIMA: PERFIL E VENDAS RÁPIDAS */}
        <View style={styles.row}>
          {/* PERFIL */}
          <View style={[styles.card, styles.profileCard]}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.userName} numberOfLines={2}>
                  {perfilNome}
                </Text>
              </View>
              <View style={styles.streakBox}>
                <FontAwesome5
                  name="fire"
                  size={16}
                  color={ofensiva > 0 ? "#F59E0B" : "#475569"}
                />
                <Text
                  style={[
                    styles.streakText,
                    { color: ofensiva > 0 ? "#F8FAFC" : "#64748B" },
                  ]}
                >
                  {ofensiva}
                </Text>
              </View>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressInfo}>
                <Text style={styles.progressLabel} numberOfLines={1}>
                  {metaAtiva
                    ? `Faltam ${metaAtiva.vendas_requeridas - totalVendasCiclo} para ${metaAtiva.nome_meta}`
                    : "Ciclo atual"}
                </Text>
                <View style={styles.progressValueRow}>
                  <Text style={styles.progressValueText}>
                    {totalVendasCiclo}/
                    {metaAtiva ? metaAtiva.vendas_requeridas : 0}
                  </Text>
                  {progressoMeta >= 100 && (
                    <FontAwesome5
                      name="fire"
                      size={11}
                      color="#EF4444"
                      style={{ marginLeft: 4 }}
                    />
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

          {/* NOVO WIDGET DE AÇÃO RÁPIDA (VENDAS) */}
          <View style={[styles.card, styles.salesCard]}>
            <View style={styles.salesHeaderRow}>
              <View style={styles.salesHeaderIcon}>
                <Ionicons name="cart-outline" size={16} color="#10B981" />
              </View>
              <Text style={styles.salesLabel} numberOfLines={1}>
                {produtoPrincipal ? produtoPrincipal.nome_produto : "Vendas"}
              </Text>
            </View>

            <View style={styles.salesWidgetContainer}>
              <TouchableOpacity
                style={styles.stepperButtonMinus}
                onPress={removerUltimaVendaHoje}
              >
                <Ionicons name="remove" size={20} color="#64748B" />
              </TouchableOpacity>

              <View style={styles.salesCountWrapper}>
                <Text
                  style={styles.salesCount}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {vendasHoje}
                </Text>
                <Text style={styles.salesCountLabel}>HOJE</Text>
              </View>

              <TouchableOpacity
                style={styles.stepperButtonAddGlow}
                onPress={registrarVendaRapida}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={32} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <Text style={styles.salesTarget}>+150 XP por fechamento</Text>
          </View>
        </View>

        {/* BARRA DE XP CLICÁVEL */}
        <TouchableOpacity
          style={[styles.card, styles.xpCard]}
          onPress={() => setModalXpVisivel(true)}
          activeOpacity={0.8}
        >
          <View style={styles.xpCardHeader}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={[
                  styles.xpIconCircle,
                  { backgroundColor: patenteAtual.cor },
                ]}
              >
                <FontAwesome5
                  name={patenteAtual.icone}
                  size={18}
                  color="#0F172A"
                />
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.xpCardTitle}>{patenteAtual.titulo}</Text>
                <Text style={styles.xpCardSubtitle}>Acumulou {totalXP} XP</Text>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color="#64748B" />
          </View>

          <View style={styles.xpProgressSection}>
            <View style={styles.progressInfo}>
              <Text style={styles.progressLabel}>
                Próxima promoção em {patenteAtual.xpMax - totalXP} XP
              </Text>
              <Text
                style={[styles.progressValueText, { color: patenteAtual.cor }]}
              >
                {progressoBarraXP.toFixed(0)}%
              </Text>
            </View>
            <View style={[styles.progressBarBackground, { height: 6 }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${progressoBarraXP}%`,
                    backgroundColor: patenteAtual.cor,
                  },
                ]}
              />
            </View>
          </View>
        </TouchableOpacity>

        {/* CÁLCULO FINANCEIRO */}
        <TouchableOpacity
          style={[styles.card, { paddingBottom: 16 }]}
          onPress={() => router.push("/finance")}
          activeOpacity={0.8}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              {modoUsuario === "3" ? "Lucro do Ciclo" : "Comissões do Ciclo"}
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
            <>
              <View style={styles.financeContentRow}>
                <View style={styles.financeMainValues}>
                  <Text style={styles.financeLabel}>Ganhos no Ciclo</Text>
                  <Text style={styles.financeValueMain}>
                    {isFinanceVisible
                      ? `R$ ${financasAtual.toFixed(2).replace(".", ",")}`
                      : "R$ ••••••"}
                  </Text>
                </View>

                <View style={styles.financeProjecaoBox}>
                  <Text style={[styles.financeLabel, { textAlign: "right" }]}>
                    Projeção Final
                  </Text>
                  <Text style={styles.financeValueSecondary}>
                    {isFinanceVisible
                      ? `R$ ${financasProjecao.toFixed(2).replace(".", ",")}`
                      : "R$ ••••••"}
                  </Text>
                </View>
              </View>

              <View style={styles.financeGatilhoBanner}>
                <View style={styles.gatilhoIconBox}>
                  <Ionicons name="rocket-outline" size={16} color="#0EA5E9" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.gatilhoLabel}>
                    Próximo Alvo:{" "}
                    {proximaMetaPonteiro
                      ? proximaMetaPonteiro.nome_meta
                      : "Todas Batidas!"}
                  </Text>
                  <Text style={styles.gatilhoValor}>
                    {faltaProxMeta > 0
                      ? `Faltam ${faltaProxMeta} vendas`
                      : "Ganhos Máximos Atingidos!"}
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </View>
            </>
          ) : (
            <View style={{ paddingVertical: 10, alignItems: "center" }}>
              <Ionicons
                name="calculator-outline"
                size={32}
                color="#F59E0B"
                style={{ marginBottom: 10 }}
              />
              <Text
                style={{
                  color: "#F59E0B",
                  fontSize: 15,
                  fontWeight: "700",
                  marginBottom: 4,
                }}
              >
                Motor Desligado
              </Text>
              <Text
                style={{ color: "#94A3B8", fontSize: 12, textAlign: "center" }}
              >
                Toque aqui para definir as suas comissões.
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* HALL DE TROFÉUS (SINCRONIZADO COM A NOVA SALA) */}
        <Text style={styles.sectionTitle}>Conquistas Recentes</Text>
        <TouchableOpacity
          style={[styles.card, styles.achievementsRow]}
          onPress={() => router.push("/achievements")}
          activeOpacity={0.8}
        >
          {baseConquistas.map((item, index) => {
            const isUnlocked = conquistasDesbloqueadas.includes(item.id);
            return (
              <View key={index} style={styles.achievementItem}>
                <View
                  style={[
                    styles.achievementIconCircle,
                    isUnlocked
                      ? {
                          backgroundColor: `${item.cor}15`,
                          borderColor: `${item.cor}50`,
                          borderWidth: 1,
                        }
                      : {
                          backgroundColor: "#0B1120",
                          borderWidth: 1,
                          borderColor: "rgba(255,255,255,0.05)",
                        },
                  ]}
                >
                  {isUnlocked ? (
                    <FontAwesome5
                      name={item.icone}
                      size={18}
                      color={item.cor}
                    />
                  ) : (
                    <Feather name="lock" size={16} color="#475569" />
                  )}
                </View>
                <Text
                  style={[
                    styles.achievementLabel,
                    !isUnlocked && { color: "#475569" },
                  ]}
                  numberOfLines={1}
                >
                  {isUnlocked ? item.titulo : "Secreto"}
                </Text>
              </View>
            );
          })}
        </TouchableOpacity>
      </ScrollView>

      {/* RODAPÉ ABSOLUTO FLUTUANTE */}
      <View style={styles.floatingFooter}>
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
              <Ionicons name="people" size={24} color="#0F172A" />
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
      </View>

      {}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalCicloVisivel}
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={styles.cicleCard}>
            <Animated.View
              style={[
                styles.trophyContainer,
                { transform: [{ scale: scaleAnim }] },
              ]}
            >
              <Ionicons name="trophy" size={80} color="#F59E0B" />
            </Animated.View>
            <Text style={styles.cicleTitle}>Ciclo Encerrado!</Text>
            <Text style={styles.cicleSubTitle}>
              Parabéns pelo seu esforço. Aqui estão os seus resultados oficiais:
            </Text>
            <View style={styles.statsCicleBox}>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Total de Vendas</Text>
                <Text style={styles.statValue}>{dadosFechamento.vendas}</Text>
              </View>
              <View
                style={{ width: 1, backgroundColor: "rgba(255,255,255,0.1)" }}
              />
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Comissão Gerada</Text>
                <Text style={[styles.statValue, { color: "#10B981" }]}>
                  R$ {dadosFechamento.comissao.toFixed(2).replace(".", ",")}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.btnNovoCiclo}
              onPress={iniciarNovoCiclo}
            >
              <Text style={styles.btnNovoCicloText}>
                Ligar os Motores: Novo Ciclo
              </Text>
              <Ionicons name="flame" size={18} color="#0F172A" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalXpVisivel}
        onRequestClose={() => setModalXpVisivel(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlayBottom}
          activeOpacity={1}
          onPressOut={() => setModalXpVisivel(false)}
        >
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalContentBottom}>
              <View style={styles.modalDragHandle} />

              <View
                style={{
                  alignItems: "center",
                  marginBottom: 24,
                  marginTop: 10,
                }}
              >
                <View
                  style={[
                    styles.xpIconCircleGrande,
                    {
                      backgroundColor: patenteAtual.cor,
                      borderColor: `${patenteAtual.cor}40`,
                    },
                  ]}
                >
                  <FontAwesome5
                    name={patenteAtual.icone}
                    size={32}
                    color="#0F172A"
                  />
                </View>
                <Text style={styles.modalTitle}>
                  Patente: {patenteAtual.titulo}
                </Text>
                <Text style={{ color: "#94A3B8", fontSize: 14 }}>
                  Total Histórico: {totalXP} XP
                </Text>
              </View>

              <Text style={styles.sectionTitleModal}>
                Distribuição do seu XP
              </Text>

              <View style={styles.xpDetailList}>
                <View style={styles.xpDetailRow}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name="cart"
                      size={18}
                      color="#10B981"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.xpDetailLabel}>
                      Fechos de Vendas (+150 XP)
                    </Text>
                  </View>
                  <Text style={styles.xpDetailValue}>
                    {xpDetalhado.vendas} pt
                  </Text>
                </View>
                <View style={styles.xpDetailRow}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name="target"
                      size={18}
                      color="#F59E0B"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.xpDetailLabel}>
                      Superação de Metas (+1000 XP)
                    </Text>
                  </View>
                  <Text style={styles.xpDetailValue}>
                    {xpDetalhado.metas} pt
                  </Text>
                </View>
                <View style={styles.xpDetailRow}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name="people"
                      size={18}
                      color="#0EA5E9"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.xpDetailLabel}>
                      Criação de Leads (+10 XP)
                    </Text>
                  </View>
                  <Text style={styles.xpDetailValue}>
                    {xpDetalhado.leads} pt
                  </Text>
                </View>
                <View style={styles.xpDetailRow}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name="trophy"
                      size={18}
                      color="#8B5CF6"
                      style={{ marginRight: 10 }}
                    />
                    <Text style={styles.xpDetailLabel}>Troféus Bônus</Text>
                  </View>
                  <Text style={styles.xpDetailValue}>
                    {xpDetalhado.conquistas} pt
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalXpVisivel(false)}
              >
                <Text
                  style={{ color: "#F8FAFC", fontWeight: "bold", fontSize: 15 }}
                >
                  Fechar Raio-X
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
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
  scrollContainer: { padding: 16, paddingBottom: 140 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#F8FAFC",
    letterSpacing: 0.5,
  },
  headerDate: {
    color: "#0EA5E9",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    marginTop: 2,
    letterSpacing: 1,
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E293B",
    borderRadius: 21,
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
    flex: 1.1,
    marginRight: 12,
    justifyContent: "space-between",
    marginBottom: 0,
  },
  userName: { color: "#F8FAFC", fontSize: 20, fontWeight: "700" },
  streakBox: {
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  streakText: { fontSize: 13, fontWeight: "700", marginTop: 4 },

  progressSection: { marginTop: 16 },
  progressInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  progressLabel: {
    color: "#94A3B8",
    fontSize: 12,
    flex: 1,
    marginRight: 5,
    fontWeight: "500",
  },
  progressValueRow: { flexDirection: "row", alignItems: "center" },
  progressValueText: { color: "#F8FAFC", fontSize: 12, fontWeight: "700" },
  progressBarBackground: {
    height: 8,
    backgroundColor: "#334155",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: { height: "100%", borderRadius: 4 },

  /* --- WIDGET DE VENDA RÁPIDA REDESENHADO --- */
  salesCard: {
    flex: 0.9,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    paddingVertical: 16,
  },
  salesHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    width: "100%",
    justifyContent: "center",
  },
  salesHeaderIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  salesLabel: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },

  salesWidgetContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  stepperButtonMinus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
  },

  salesCountWrapper: { alignItems: "center", justifyContent: "center" },
  salesCount: { color: "#F8FAFC", fontSize: 32, fontWeight: "800" },
  salesCountLabel: {
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },

  stepperButtonAddGlow: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOpacity: 0.5,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  salesTarget: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
    fontStyle: "italic",
  },

  xpCard: { padding: 18, marginBottom: 20 },
  xpCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  xpCardTitle: { color: "#F8FAFC", fontSize: 16, fontWeight: "700" },
  xpCardSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  xpIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  xpProgressSection: { marginTop: 16 },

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
    paddingVertical: 18,
  },
  achievementItem: { alignItems: "center", width: (width - 64) / 3 },
  achievementIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  achievementLabel: {
    color: "#F8FAFC",
    fontSize: 11,
    textAlign: "center",
    fontWeight: "600",
  },

  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },
  financeContentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 16,
  },
  financeMainValues: { flex: 1 },
  financeLabel: { color: "#94A3B8", fontSize: 12, fontWeight: "500" },
  financeValueMain: {
    color: "#10B981",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,
  },
  financeProjecaoBox: { alignItems: "flex-end" },
  financeValueSecondary: {
    color: "#0EA5E9",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  financeGatilhoBanner: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.08)",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.2)",
    alignItems: "center",
    marginTop: 4,
  },
  gatilhoIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(14, 165, 233, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  gatilhoLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 2,
  },
  gatilhoValor: { color: "#F8FAFC", fontSize: 13, fontWeight: "500" },

  floatingFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === "ios" ? 24 : 38,
    paddingTop: 12,
    backgroundColor: "#0F172A",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
  },
  actionButtonsRow: { flexDirection: "row", justifyContent: "space-between" },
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
    width: 44,
    height: 44,
    borderRadius: 14,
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

  /* --- MODAIS COM ESTRUTURA SÓLIDA --- */
  modalOverlayBottom: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  modalContentBottom: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.4,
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

  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  cicleCard: {
    backgroundColor: "#1E293B",
    width: "100%",
    borderRadius: 24,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
  },

  modalTitle: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  sectionTitleModal: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginLeft: 0,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingBottom: 10,
    marginTop: 10,
  },
  xpIconCircleGrande: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginBottom: 12,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },

  xpDetailList: { marginTop: 10, marginBottom: 20 },
  xpDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.02)",
  },
  xpDetailLabel: { color: "#F8FAFC", fontSize: 14, fontWeight: "500" },
  xpDetailValue: { color: "#0EA5E9", fontSize: 14, fontWeight: "700" },
  modalCloseBtn: {
    backgroundColor: "#334155",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },

  trophyContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "rgba(245, 158, 11, 0.3)",
  },
  cicleTitle: {
    color: "#F8FAFC",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 8,
    textAlign: "center",
  },
  cicleSubTitle: {
    color: "#94A3B8",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  statsCicleBox: {
    flexDirection: "row",
    backgroundColor: "#0F172A",
    borderRadius: 16,
    width: "100%",
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    marginBottom: 24,
  },
  statItem: { flex: 1, alignItems: "center" },
  statLabel: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  statValue: { color: "#F8FAFC", fontSize: 22, fontWeight: "800" },
  btnNovoCiclo: {
    flexDirection: "row",
    backgroundColor: "#F59E0B",
    width: "100%",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnNovoCicloText: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "800",
    marginRight: 8,
  },
});
