import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Switch,
} from "react-native";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function FinanceScreen() {
  const router = useRouter();

  const [bloqueado, setBloqueado] = useState(false);
  const [qtdVendasHoje, setQtdVendasHoje] = useState(0);
  const [faturamentoExato, setFaturamentoExato] = useState(0);
  const [listaMetas, setListaMetas] = useState([]);

  const [tipoComissao, setTipoComissao] = useState("1");
  const [inputPercentual, setInputPercentual] = useState("");
  const [inputValorFixo, setInputValorFixo] = useState("");
  const [inputCusto, setInputCusto] = useState("");
  const [custosFixos, setCustosFixos] = useState("");

  const [usaSalario, setUsaSalario] = useState(false);
  const [inputSalarioBase, setInputSalarioBase] = useState("");
  const [usaAcelerador, setUsaAcelerador] = useState(false);
  const [valoresMetas, setValoresMetas] = useState({});

  const [resultado, setResultado] = useState(null);

  const regras = [
    { id: "1", nome: "Percentual %", icone: "percent" },
    { id: "2", nome: "Valor Fixo", icone: "dollar-sign" },
    { id: "3", nome: "Sobre Lucro", icone: "pie-chart" },
  ];

  const explicacoes = {
    1: "Ganha uma percentagem direta sobre o valor de cada venda. Ideal para Imóveis, Seguros e Varejo.",
    2: "Ganha um valor fixo (R$) cravado por cada contrato. Ideal para Telefonia e Assinaturas.",
    3: "Para Autônomos. A comissão é apenas sobre o Lucro Líquido (Receita - Custos).",
  };

  useFocusEffect(
    useCallback(() => {
      validarE_CarregarDados();
    }, []),
  );

  const validarE_CarregarDados = async () => {
    try {
      const produtos = await db.getAllAsync("SELECT * FROM produtos");
      const metas = await db.getAllAsync(
        "SELECT * FROM metas ORDER BY vendas_requeridas ASC",
      );

      if (produtos.length === 0 || metas.length === 0) {
        setBloqueado(true);
        Alert.alert(
          "Configuração Pendente",
          "Para calcular as comissões de forma inteligente, cadastre pelo menos 1 Produto e 1 Meta nas Configurações.",
          [
            {
              text: "Ir para Configurações",
              onPress: () => router.replace("/settings"),
            },
          ],
        );
        return;
      }
      setListaMetas(metas);

      const configRes = await db.getAllAsync(
        "SELECT data_inicio_ciclo, motor_financeiro FROM configuracoes LIMIT 1",
      );
      const dataInicio =
        configRes.length > 0 && configRes[0].data_inicio_ciclo
          ? configRes[0].data_inicio_ciclo
          : "1970-01-01";

      const vendasRes = await db.getAllAsync(
        `SELECT COUNT(id) as qtd, SUM(valor_venda) as total_vendido FROM historico_vendas WHERE data_venda >= '${dataInicio}'`,
      );
      const qtd = vendasRes[0].qtd || 0;
      const totalFaturamento = vendasRes[0].total_vendido || 0;

      setQtdVendasHoje(qtd);
      setFaturamentoExato(totalFaturamento);

      if (configRes.length > 0 && configRes[0].motor_financeiro) {
        try {
          const configSalva = JSON.parse(configRes[0].motor_financeiro);
          if (configSalva.tipo) setTipoComissao(configSalva.tipo);
          if (configSalva.fixo) setInputValorFixo(configSalva.fixo);
          if (configSalva.percentual)
            setInputPercentual(configSalva.percentual);
          if (configSalva.custo) setInputCusto(configSalva.custo);
          if (configSalva.custosFixos) setCustosFixos(configSalva.custosFixos);
          if (configSalva.valoresMetas)
            setValoresMetas(configSalva.valoresMetas);

          if (configSalva.salario) {
            setInputSalarioBase(configSalva.salario);
            setUsaSalario(configSalva.usaSalario || false);
          }
          if (configSalva.usaAcelerador !== undefined) {
            setUsaAcelerador(configSalva.usaAcelerador);
          }
        } catch (e) {}
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleMudancaValorMeta = (metaId, valor) => {
    setValoresMetas((prev) => ({ ...prev, [metaId]: valor }));
  };

  const calcularComissao = () => {
    const faturamentoReal = faturamentoExato;
    const ticketMedio = qtdVendasHoje > 0 ? faturamentoReal / qtdVendasHoje : 0;

    const ultimaMetaObj =
      listaMetas.length > 0
        ? listaMetas[listaMetas.length - 1]
        : { vendas_requeridas: 1 };
    const ultimaMeta = ultimaMetaObj.vendas_requeridas;
    const projecaoFaturamento = ultimaMeta * ticketMedio;

    let metaAtualObj = null;
    let proxMetaObj = null;

    for (let i = 0; i < listaMetas.length; i++) {
      if (qtdVendasHoje >= listaMetas[i].vendas_requeridas) {
        metaAtualObj = listaMetas[i];
      } else {
        if (!proxMetaObj) proxMetaObj = listaMetas[i];
        break;
      }
    }

    const valSalarioNum = usaSalario
      ? parseFloat(inputSalarioBase.replace(",", ".")) || 0
      : 0;

    let valBaseNum = 0;
    if (tipoComissao === "1")
      valBaseNum = parseFloat(inputPercentual.replace(",", ".")) || 0;
    else if (tipoComissao === "2")
      valBaseNum = parseFloat(inputValorFixo.replace(",", ".")) || 0;
    else if (tipoComissao === "3") {
      const percInput = parseFloat(inputPercentual.replace(",", "."));
      valBaseNum = isNaN(percInput) ? 100 : percInput;
    }

    let taxaAtual = valBaseNum;
    if (usaAcelerador && metaAtualObj && valoresMetas[metaAtualObj.id]) {
      taxaAtual =
        parseFloat(valoresMetas[metaAtualObj.id].replace(",", ".")) ||
        valBaseNum;
    }

    let taxaProjecao = valBaseNum;
    if (usaAcelerador && ultimaMetaObj && valoresMetas[ultimaMetaObj.id]) {
      taxaProjecao =
        parseFloat(valoresMetas[ultimaMetaObj.id].replace(",", ".")) ||
        valBaseNum;
    }

    let atual = valSalarioNum;
    let projecao = valSalarioNum;

    switch (tipoComissao) {
      case "1":
        atual += faturamentoReal * (taxaAtual / 100);
        projecao += projecaoFaturamento * (taxaProjecao / 100);
        break;
      case "2":
        atual += qtdVendasHoje * taxaAtual;
        projecao += ultimaMeta * taxaProjecao;
        break;
      case "3":
        const valCustoVenda = parseFloat(inputCusto.replace(",", ".")) || 0;
        const valCustoFixoMensal =
          parseFloat(custosFixos.replace(",", ".")) || 0;

        const lucroAtual =
          faturamentoReal - valCustoVenda * qtdVendasHoje - valCustoFixoMensal;
        atual += lucroAtual > 0 ? lucroAtual * (taxaAtual / 100) : 0;

        const lucroProj =
          projecaoFaturamento - valCustoVenda * ultimaMeta - valCustoFixoMensal;
        projecao += lucroProj > 0 ? lucroProj * (taxaProjecao / 100) : 0;
        break;
    }

    setResultado({
      atual,
      projecao,
      metaAtual: metaAtualObj ? metaAtualObj.nome_meta : "Nenhuma",
      proxMeta: proxMetaObj ? proxMetaObj.nome_meta : "Todas batidas!",
      faltaProxMeta: proxMetaObj
        ? proxMetaObj.vendas_requeridas - qtdVendasHoje
        : 0,
    });
  };

  const salvarMotorFinanceiro = async () => {
    try {
      const configJson = JSON.stringify({
        tipo: tipoComissao,
        fixo: inputValorFixo,
        percentual: inputPercentual,
        custo: inputCusto,
        custosFixos: custosFixos,
        salario: inputSalarioBase,
        usaSalario: usaSalario,
        usaAcelerador: usaAcelerador,
        valoresMetas: valoresMetas,
      });

      await db.runAsync(
        "UPDATE configuracoes SET motor_financeiro = ? WHERE id = 1",
        [configJson],
      );

      // Checagem garantida do Troféu Lobo de Wall Street
      const conqCheck = await db.getAllAsync(
        "SELECT COUNT(*) as qtd FROM conquistas WHERE codigo_trofeu = 'motor_configurado'",
      );
      if (conqCheck[0].qtd === 0) {
        await db.runAsync("INSERT INTO conquistas (codigo_trofeu) VALUES (?)", [
          "motor_configurado",
        ]);
        await db.runAsync("INSERT INTO xp_log (acao, pontos) VALUES (?, ?)", [
          "conquistas",
          300,
        ]);
        Alert.alert(
          "🏆 Troféu Desbloqueado!",
          "Lobo de Wall Street! Motor financeiro configurado! (+300 XP)",
          [{ text: "Incrível!" }],
        );
      } else {
        Alert.alert(
          "Sucesso",
          "Modelo Financeiro atualizado. O Dashboard refletirá estas mudanças.",
        );
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível guardar a regra.");
    }
  };

  const renderAceleradorDeMetas = (simboloLabel, placeholder) => {
    return (
      <View
        style={[
          styles.aceleradorCard,
          usaAcelerador && styles.aceleradorCardActive,
        ]}
      >
        <View style={styles.switchRow}>
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            <MaterialCommunityIcons
              name="rocket-launch-outline"
              size={20}
              color={usaAcelerador ? "#10B981" : "#64748B"}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[
                styles.switchLabel,
                usaAcelerador && { color: "#10B981" },
              ]}
            >
              Metas escalonam o ganho?
            </Text>
          </View>
          <Switch
            value={usaAcelerador}
            onValueChange={setUsaAcelerador}
            trackColor={{ false: "#334155", true: "#10B981" }}
            thumbColor="#F8FAFC"
          />
        </View>

        {usaAcelerador && (
          <View style={styles.aceleradorContent}>
            <Text style={styles.helperTextDestaque}>
              Defina o NOVO valor que passará a ganhar por venda ao atingir cada
              uma destas metas:
            </Text>

            {listaMetas.map((meta) => (
              <View key={meta.id} style={styles.metaDegrauBox}>
                <View style={styles.metaDegrauHeader}>
                  <Text style={styles.metaDegrauTitle}>{meta.nome_meta}</Text>
                  <View style={styles.metaDegrauBadge}>
                    <Text style={styles.metaDegrauBadgeText}>
                      {meta.vendas_requeridas} vendas
                    </Text>
                  </View>
                </View>

                <View style={styles.inputPrefixContainer}>
                  <View style={styles.inputPrefixBox}>
                    <Text style={styles.inputPrefixText}>{simboloLabel}</Text>
                  </View>
                  <TextInput
                    style={styles.inputWithPrefix}
                    placeholder={placeholder}
                    placeholderTextColor="#475569"
                    keyboardType="numeric"
                    value={valoresMetas[meta.id] || ""}
                    onChangeText={(val) => handleMudancaValorMeta(meta.id, val)}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderInputsDinamicos = () => {
    switch (tipoComissao) {
      case "1":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Sua comissão base (%)</Text>
              <View style={styles.inputPrefixContainer}>
                <View style={styles.inputPrefixBox}>
                  <Text style={styles.inputPrefixText}>%</Text>
                </View>
                <TextInput
                  style={styles.inputWithPrefix}
                  placeholder="Ex: 5"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  value={inputPercentual}
                  onChangeText={setInputPercentual}
                />
              </View>
            </View>
            {renderAceleradorDeMetas("%", "Ex: 7")}
          </>
        );
      case "2":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Comissão fixa base (R$)</Text>
              <View style={styles.inputPrefixContainer}>
                <View style={styles.inputPrefixBox}>
                  <Text style={styles.inputPrefixText}>R$</Text>
                </View>
                <TextInput
                  style={styles.inputWithPrefix}
                  placeholder="Ex: 50.00"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  value={inputValorFixo}
                  onChangeText={setInputValorFixo}
                />
              </View>
            </View>
            {renderAceleradorDeMetas("R$", "Ex: 60.00")}
          </>
        );
      case "3":
        return (
          <>
            <View style={styles.lucroBox}>
              <Text style={styles.lucroBoxTitle}>
                <Ionicons name="briefcase-outline" size={14} /> Custos do
                Negócio
              </Text>
              <View style={styles.inputRow}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: 10 }]}>
                  <Text style={styles.inputLabel}>Produção/Venda</Text>
                  <View style={styles.inputPrefixContainer}>
                    <View style={styles.inputPrefixBox}>
                      <Text style={styles.inputPrefixText}>R$</Text>
                    </View>
                    <TextInput
                      style={styles.inputWithPrefix}
                      placeholder="Ex: 45"
                      placeholderTextColor="#475569"
                      keyboardType="numeric"
                      value={inputCusto}
                      onChangeText={setInputCusto}
                    />
                  </View>
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Fixo Mensal</Text>
                  <View style={styles.inputPrefixContainer}>
                    <View style={styles.inputPrefixBox}>
                      <Text style={styles.inputPrefixText}>R$</Text>
                    </View>
                    <TextInput
                      style={styles.inputWithPrefix}
                      placeholder="Ex: 1000"
                      placeholderTextColor="#475569"
                      keyboardType="numeric"
                      value={custosFixos}
                      onChangeText={setCustosFixos}
                    />
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                % de Retirada do Lucro (Pró-labore)
              </Text>
              <View style={styles.inputPrefixContainer}>
                <View style={styles.inputPrefixBox}>
                  <Text style={styles.inputPrefixText}>%</Text>
                </View>
                <TextInput
                  style={styles.inputWithPrefix}
                  placeholder="Ex: 50 (Padrão 100%)"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  value={inputPercentual}
                  onChangeText={setInputPercentual}
                />
              </View>
            </View>
            {renderAceleradorDeMetas("%", "Ex: 70")}
          </>
        );
      default:
        return null;
    }
  };

  if (bloqueado) {
    return (
      <View style={styles.container}>
        <Text style={{ color: "#94A3B8", textAlign: "center", marginTop: 100 }}>
          Verificando permissões e dependências...
        </Text>
      </View>
    );
  }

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
          <View>
            <Text style={styles.headerTitle}>Motor Financeiro</Text>
            <Text
              style={{ color: "#94A3B8", fontSize: 12, textAlign: "center" }}
            >
              Setup de Ganhos
            </Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>1. Tipologia de Cálculo</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.carousel}
            contentContainerStyle={{ paddingRight: 20 }}
          >
            {regras.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={[
                  styles.chip,
                  tipoComissao === r.id && styles.chipActive,
                ]}
                onPress={() => {
                  setTipoComissao(r.id);
                  setResultado(null);
                  setUsaAcelerador(false);
                }}
              >
                <Feather
                  name={r.icone}
                  size={16}
                  color={tipoComissao === r.id ? "#10B981" : "#94A3B8"}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={[
                    styles.chipText,
                    tipoComissao === r.id && styles.chipTextActive,
                  ]}
                >
                  {r.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.infoCard}>
            <Ionicons
              name="bulb"
              size={24}
              color="#0EA5E9"
              style={{ marginRight: 12 }}
            />
            <Text style={styles.infoText}>{explicacoes[tipoComissao]}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons
                name="cog-transfer-outline"
                size={20}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>
                2. Variáveis de Comissionamento
              </Text>
            </View>

            <View
              style={[
                styles.aceleradorCard,
                usaSalario && {
                  borderColor: "rgba(14, 165, 233, 0.4)",
                  backgroundColor: "rgba(14, 165, 233, 0.03)",
                },
              ]}
            >
              <View style={styles.switchRow}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    flex: 1,
                  }}
                >
                  <Ionicons
                    name="cash-outline"
                    size={20}
                    color={usaSalario ? "#0EA5E9" : "#64748B"}
                    style={{ marginRight: 8 }}
                  />
                  <Text
                    style={[
                      styles.switchLabel,
                      usaSalario && { color: "#0EA5E9" },
                    ]}
                  >
                    Recebe Salário/Fixo Mensal?
                  </Text>
                </View>
                <Switch
                  value={usaSalario}
                  onValueChange={setUsaSalario}
                  trackColor={{ false: "#334155", true: "#0EA5E9" }}
                  thumbColor="#F8FAFC"
                />
              </View>
              {usaSalario && (
                <View style={styles.aceleradorContent}>
                  <Text style={styles.inputLabel}>Salário Base (R$)</Text>
                  <View style={styles.inputPrefixContainer}>
                    <View
                      style={[
                        styles.inputPrefixBox,
                        { backgroundColor: "rgba(14, 165, 233, 0.1)" },
                      ]}
                    >
                      <Text
                        style={[styles.inputPrefixText, { color: "#0EA5E9" }]}
                      >
                        R$
                      </Text>
                    </View>
                    <TextInput
                      style={styles.inputWithPrefix}
                      placeholder="Ex: 1500.00"
                      placeholderTextColor="#475569"
                      keyboardType="numeric"
                      value={inputSalarioBase}
                      onChangeText={setInputSalarioBase}
                    />
                  </View>
                </View>
              )}
            </View>

            {renderInputsDinamicos()}

            <TouchableOpacity style={styles.calcBtn} onPress={calcularComissao}>
              <MaterialCommunityIcons
                name="calculator-variant"
                size={20}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.calcBtnText}>Testar Simulação</Text>
            </TouchableOpacity>
          </View>

          {resultado && (
            <View style={styles.resultContainer}>
              <Text style={styles.sectionTitle}>
                3. Resultados da Simulação
              </Text>

              <View style={styles.resultCardsRow}>
                <View
                  style={[
                    styles.resultCard,
                    {
                      borderColor: "rgba(245, 158, 11, 0.4)",
                      backgroundColor: "rgba(245, 158, 11, 0.08)",
                    },
                  ]}
                >
                  <Text style={styles.resLabel}>Ganhando Agora</Text>
                  <Text style={[styles.resValue, { color: "#F59E0B" }]}>
                    R$ {resultado.atual.toFixed(2).replace(".", ",")}
                  </Text>
                  <Text style={styles.resDesc}>Acumulado atual</Text>
                </View>

                <View
                  style={[
                    styles.resultCard,
                    {
                      borderColor: "rgba(16, 185, 129, 0.4)",
                      backgroundColor: "rgba(16, 185, 129, 0.08)",
                    },
                  ]}
                >
                  <Text style={styles.resLabel}>Potencial Máximo</Text>
                  <Text style={[styles.resValue, { color: "#10B981" }]}>
                    R$ {resultado.projecao.toFixed(2).replace(".", ",")}
                  </Text>
                  <Text style={styles.resDesc}>Batendo metas</Text>
                </View>
              </View>

              <View style={styles.metaStatusBox}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Degrau Atual:</Text>
                  <Text style={styles.metaValue}>{resultado.metaAtual}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Próximo Degrau:</Text>
                  <Text style={styles.metaValue}>{resultado.proxMeta}</Text>
                </View>
                <View
                  style={[
                    styles.metaRow,
                    { borderBottomWidth: 0, paddingBottom: 0 },
                  ]}
                >
                  <Text style={styles.metaLabel}>Faltam para subir:</Text>
                  <Text style={[styles.metaValue, { color: "#EF4444" }]}>
                    {resultado.faltaProxMeta} vendas
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={salvarMotorFinanceiro}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color="#0F172A"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.saveBtnText}>Salvar Modelo Financeiro</Text>
              </TouchableOpacity>
            </View>
          )}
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
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#F8FAFC",
    textAlign: "center",
  },
  scrollContainer: { padding: 16, paddingBottom: 40 },

  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 14,
    marginLeft: 4,
    letterSpacing: 0.5,
  },

  carousel: { marginBottom: 16, flexGrow: 0 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E293B",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  chipActive: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.4)",
  },
  chipText: { color: "#94A3B8", fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: "#10B981" },

  infoCard: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.05)",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.15)",
    alignItems: "center",
  },
  infoText: { color: "#94A3B8", fontSize: 12, lineHeight: 18, flex: 1 },

  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingBottom: 12,
  },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },

  inputGroup: { marginBottom: 16 },
  inputRow: { flexDirection: "row", justifyContent: "space-between" },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
  },

  inputPrefixContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    overflow: "hidden",
  },
  inputPrefixBox: {
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: "rgba(255,255,255,0.05)",
    justifyContent: "center",
    alignItems: "center",
  },
  inputPrefixText: { color: "#94A3B8", fontWeight: "bold", fontSize: 14 },
  inputWithPrefix: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: "#F8FAFC",
    fontSize: 15,
  },

  aceleradorCard: {
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    marginBottom: 20,
  },
  aceleradorCardActive: {
    borderColor: "rgba(16, 185, 129, 0.3)",
    backgroundColor: "rgba(16, 185, 129, 0.02)",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  switchLabel: { color: "#94A3B8", fontSize: 13, fontWeight: "700" },

  aceleradorContent: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
    paddingTop: 16,
  },
  helperTextDestaque: {
    color: "#64748B",
    fontSize: 11,
    fontStyle: "italic",
    marginBottom: 16,
    lineHeight: 16,
  },

  metaDegrauBox: {
    backgroundColor: "#0F172A",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.03)",
    marginBottom: 12,
  },
  metaDegrauHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  metaDegrauTitle: { color: "#F8FAFC", fontSize: 14, fontWeight: "700" },
  metaDegrauBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaDegrauBadgeText: { color: "#10B981", fontSize: 10, fontWeight: "700" },

  lucroBox: {
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    marginBottom: 20,
  },
  lucroBoxTitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 12,
    letterSpacing: 0.5,
  },

  calcBtn: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.3)",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  calcBtnText: { color: "#0EA5E9", fontWeight: "700", fontSize: 15 },

  resultContainer: { marginTop: 10 },
  resultCardsRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  resultCard: {
    flex: 1,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resLabel: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  resValue: { fontSize: 24, fontWeight: "800", marginBottom: 4 },
  resDesc: { color: "#64748B", fontSize: 11, textAlign: "center" },

  metaStatusBox: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  metaLabel: { color: "#94A3B8", fontSize: 13, fontWeight: "500" },
  metaValue: { color: "#F8FAFC", fontSize: 13, fontWeight: "700" },

  saveBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  saveBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 15 },
});
