import React, { useState, useEffect, useCallback } from "react";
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
} from "react-native";
import {
  Ionicons,
  MaterialCommunityIcons,
  FontAwesome5,
  Feather,
} from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("elitesales.db");

export default function FinanceScreen() {
  const router = useRouter();

  // Dados Reais (do Banco)
  const [bloqueado, setBloqueado] = useState(false);
  const [qtdVendasHoje, setQtdVendasHoje] = useState(0);
  const [faturamentoExato, setFaturamentoExato] = useState(0); // Faturamento LIDO DO BANCO
  const [listaMetas, setListaMetas] = useState([]);

  // Estados do Formulário Dinâmico
  const [tipoComissao, setTipoComissao] = useState("1");
  const [inputPercentual, setInputPercentual] = useState("");
  const [inputValorFixo, setInputValorFixo] = useState("");
  const [inputCusto, setInputCusto] = useState("");
  const [inputBonus, setInputBonus] = useState("");
  const [inputIntegrantes, setInputIntegrantes] = useState("1");

  // Resultados do Cálculo
  const [resultado, setResultado] = useState(null);

  const regras = [
    { id: "1", nome: "Percentual", icone: "percent" },
    { id: "2", nome: "Fixa", icone: "dollar-sign" },
    { id: "3", nome: "Unitária", icone: "tag" },
    { id: "4", nome: "Escalonada (%)", icone: "trending-up" },
    { id: "5", nome: "Escalonada (R$)", icone: "bar-chart-2" },
    { id: "6", nome: "Bônus por Meta", icone: "award" },
    { id: "7", nome: "Sobre Margem", icone: "pie-chart" },
    { id: "8", nome: "Por Equipe", icone: "users" },
  ];

  useFocusEffect(
    useCallback(() => {
      validarE_CarregarDados();
    }, []),
  );

  const validarE_CarregarDados = async () => {
    try {
      // 1. TRAVA DE SEGURANÇA
      const produtos = await db.getAllAsync("SELECT * FROM produtos");
      const metas = await db.getAllAsync(
        "SELECT * FROM metas ORDER BY vendas_requeridas ASC",
      );

      if (produtos.length === 0 || metas.length === 0) {
        setBloqueado(true);
        Alert.alert(
          "Configuração Pendente",
          "Para calcular as suas comissões, precisa de cadastrar pelo menos 1 Produto e 1 Meta nas Configurações.",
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

      // 2. BUSCA DE DADOS REAIS E EXATOS
      const vendasRes = await db.getAllAsync(
        "SELECT COUNT(id) as qtd, SUM(valor_venda) as total_vendido FROM historico_vendas",
      );
      const qtd = vendasRes[0].qtd || 0;
      const totalFaturamento = vendasRes[0].total_vendido || 0;

      setQtdVendasHoje(qtd);
      setFaturamentoExato(totalFaturamento);

      // Tenta recuperar a regra guardada para preencher os campos
      const configRes = await db.getAllAsync(
        "SELECT motor_financeiro FROM configuracoes LIMIT 1",
      );
      if (configRes.length > 0 && configRes[0].motor_financeiro) {
        try {
          const configSalva = JSON.parse(configRes[0].motor_financeiro);
          if (configSalva.tipo) setTipoComissao(configSalva.tipo);
          if (configSalva.fixo) setInputValorFixo(configSalva.fixo);
          if (configSalva.percentual)
            setInputPercentual(configSalva.percentual);
          if (configSalva.custo) setInputCusto(configSalva.custo);
          if (configSalva.bonus) setInputBonus(configSalva.bonus);
          if (configSalva.integrantes)
            setInputIntegrantes(configSalva.integrantes);
        } catch (e) {}
      }
    } catch (error) {
      console.error(error);
    }
  };

  // MÁQUINA DE CÁLCULO BASEADA NO PDF
  const calcularComissao = () => {
    let atual = 0;
    let projecao = 0;

    // O Faturamento agora é a soma exata e real de todas as vendas do banco!
    const faturamentoReal = faturamentoExato;

    // Calcula o ticket médio real para poder fazer as projeções futuras de faturamento
    const ticketMedio = qtdVendasHoje > 0 ? faturamentoReal / qtdVendasHoje : 0;

    // Análise de Metas
    const ultimaMetaObj =
      listaMetas.length > 0
        ? listaMetas[listaMetas.length - 1]
        : { vendas_requeridas: 1 };
    const ultimaMeta = ultimaMetaObj.vendas_requeridas;

    // Faturamento Projetado Baseado no Desempenho Real
    const projecaoFaturamento = ultimaMeta * ticketMedio;

    let metaAtualObj = null;
    let proxMetaObj = null;
    let metasBatidas = 0;

    for (let i = 0; i < listaMetas.length; i++) {
      if (qtdVendasHoje >= listaMetas[i].vendas_requeridas) {
        metaAtualObj = listaMetas[i];
        metasBatidas++;
      } else {
        if (!proxMetaObj) proxMetaObj = listaMetas[i];
        break;
      }
    }

    const valFixoNum = parseFloat(inputValorFixo.replace(",", ".")) || 0;
    const valPercentNum = parseFloat(inputPercentual.replace(",", ".")) || 0;
    const valCustoNum = parseFloat(inputCusto.replace(",", ".")) || 0;
    const valBonusNum = parseFloat(inputBonus.replace(",", ".")) || 0;
    const numInteg = parseInt(inputIntegrantes) || 1;

    switch (tipoComissao) {
      case "1": // Percentual
        atual = faturamentoReal * (valPercentNum / 100);
        projecao = projecaoFaturamento * (valPercentNum / 100);
        break;
      case "2": // Fixa
      case "3": // Unitária (Simples)
        atual = qtdVendasHoje * valFixoNum;
        projecao = ultimaMeta * valFixoNum;
        break;
      case "4": // Escalonada (%)
        const percentUsado = metasBatidas > 0 ? valBonusNum : valPercentNum;
        atual = faturamentoReal * (percentUsado / 100);
        projecao = projecaoFaturamento * (valBonusNum / 100);
        break;
      case "5": // Escalonada (R$)
        const valorUsado = metasBatidas > 0 ? valBonusNum : valFixoNum;
        atual = qtdVendasHoje * valorUsado;
        projecao = ultimaMeta * valBonusNum;
        break;
      case "6": // Bônus por Meta
        atual = qtdVendasHoje * valFixoNum + metasBatidas * valBonusNum;
        projecao = ultimaMeta * valFixoNum + listaMetas.length * valBonusNum;
        break;
      case "7": // Margem
        const lucroAtual = faturamentoReal - valCustoNum * qtdVendasHoje;
        atual = lucroAtual > 0 ? lucroAtual * (valPercentNum / 100) : 0;
        const lucroProj = projecaoFaturamento - valCustoNum * ultimaMeta;
        projecao = lucroProj > 0 ? lucroProj * (valPercentNum / 100) : 0;
        break;
      case "8": // Equipe
        atual = (qtdVendasHoje * valFixoNum) / numInteg;
        projecao = (ultimaMeta * valFixoNum) / numInteg;
        break;
    }

    setResultado({
      atual,
      projecao,
      metaAtual: metaAtualObj ? metaAtualObj.nome_meta : "Nenhuma alcançada",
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
        bonus: inputBonus,
        integrantes: inputIntegrantes,
      });

      await db.runAsync(
        "UPDATE configuracoes SET motor_financeiro = ? WHERE id = 1",
        [configJson],
      );
      Alert.alert(
        "Sucesso",
        "Regra de Cálculo salva! O Dashboard usará esta inteligência.",
      );
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível guardar a regra.");
    }
  };

  // Renderizador Dinâmico de Inputs baseado na seleção do carrossel
  const renderInputsDinamicos = () => {
    switch (tipoComissao) {
      case "1":
        return (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Percentual de Comissão (%)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 5"
              keyboardType="numeric"
              value={inputPercentual}
              onChangeText={setInputPercentual}
            />
          </View>
        );
      case "2":
      case "3":
        return (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Valor Fixo / Unitário (R$)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: 50.00"
              keyboardType="numeric"
              value={inputValorFixo}
              onChangeText={setInputValorFixo}
            />
          </View>
        );
      case "4":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Percentual Base (%)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 5"
                keyboardType="numeric"
                value={inputPercentual}
                onChangeText={setInputPercentual}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Percentual Topo (Após bater meta) (%)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 10"
                keyboardType="numeric"
                value={inputBonus}
                onChangeText={setInputBonus}
              />
            </View>
          </>
        );
      case "5":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Valor Fixo Base (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 10.00"
                keyboardType="numeric"
                value={inputValorFixo}
                onChangeText={setInputValorFixo}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Valor Fixo Topo (Após bater meta) (R$)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 15.00"
                keyboardType="numeric"
                value={inputBonus}
                onChangeText={setInputBonus}
              />
            </View>
          </>
        );
      case "6":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Comissão Base (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 10.00"
                keyboardType="numeric"
                value={inputValorFixo}
                onChangeText={setInputValorFixo}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Valor do Bônus a cada Meta (R$)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 500.00"
                keyboardType="numeric"
                value={inputBonus}
                onChangeText={setInputBonus}
              />
            </View>
          </>
        );
      case "7":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Percentual sobre o Lucro (%)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 20"
                keyboardType="numeric"
                value={inputPercentual}
                onChangeText={setInputPercentual}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Custo Médio Unitário (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 45.00"
                keyboardType="numeric"
                value={inputCusto}
                onChangeText={setInputCusto}
              />
            </View>
          </>
        );
      case "8":
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Valor Total Fixo / Venda Equipe (R$)
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 100.00"
                keyboardType="numeric"
                value={inputValorFixo}
                onChangeText={setInputValorFixo}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Número de Integrantes da Equipe
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 3"
                keyboardType="numeric"
                value={inputIntegrantes}
                onChangeText={setInputIntegrantes}
              />
            </View>
          </>
        );
      default:
        return null;
    }
  };

  if (bloqueado) {
    return (
      <View style={styles.container}>
        <Text style={{ color: "#fff", textAlign: "center", marginTop: 100 }}>
          Verificando permissões...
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
          <Text style={styles.headerTitle}>Inteligência Financeira</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* PAINEL DE DADOS REAIS */}
          <View style={styles.dadosReaisBox}>
            <Text style={styles.dadosReaisTitle}>
              Base de Cálculo Atual (Este Mês)
            </Text>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-around",
                marginTop: 10,
              }}
            >
              <View style={{ alignItems: "center" }}>
                <Text style={styles.dadosReaisNumber}>{qtdVendasHoje}</Text>
                <Text style={styles.dadosReaisLabel}>Vendas Realizadas</Text>
              </View>
              <View style={{ alignItems: "center" }}>
                <Text style={styles.dadosReaisNumber}>
                  R$ {faturamentoExato.toFixed(2).replace(".", ",")}
                </Text>
                <Text style={styles.dadosReaisLabel}>Faturamento Exato</Text>
              </View>
            </View>
          </View>

          {/* SELETOR DE REGRAS (CARROSSEL) */}
          <Text style={styles.sectionTitle}>
            1. Escolha a Regra de Comissão
          </Text>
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
                  setResultado(null); // Limpa o resultado anterior ao trocar a regra
                }}
              >
                <Feather
                  name={r.icone}
                  size={16}
                  color={tipoComissao === r.id ? "#10B981" : "#94A3B8"}
                  style={{ marginRight: 6 }}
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

          {/* INPUTS DINÂMICOS */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons
                name="form-select"
                size={18}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.cardTitle}>2. Variáveis do Motor</Text>
            </View>

            {renderInputsDinamicos()}

            <TouchableOpacity style={styles.calcBtn} onPress={calcularComissao}>
              <MaterialCommunityIcons
                name="calculator-variant"
                size={20}
                color="#0EA5E9"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.calcBtnText}>Processar Cálculos</Text>
            </TouchableOpacity>
          </View>

          {/* PAINEL DE RESULTADOS (PROJEÇÃO) */}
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
                      backgroundColor: "rgba(245, 158, 11, 0.05)",
                    },
                  ]}
                >
                  <Text style={styles.resLabel}>Comissão Atual</Text>
                  <Text style={[styles.resValue, { color: "#F59E0B" }]}>
                    R$ {resultado.atual.toFixed(2).replace(".", ",")}
                  </Text>
                  <Text style={styles.resDesc}>Garantido este mês</Text>
                </View>

                <View
                  style={[
                    styles.resultCard,
                    {
                      borderColor: "rgba(16, 185, 129, 0.4)",
                      backgroundColor: "rgba(16, 185, 129, 0.05)",
                    },
                  ]}
                >
                  <Text style={styles.resLabel}>Projeção Final</Text>
                  <Text style={[styles.resValue, { color: "#10B981" }]}>
                    R$ {resultado.projecao.toFixed(2).replace(".", ",")}
                  </Text>
                  <Text style={styles.resDesc}>Atingindo a última meta</Text>
                </View>
              </View>

              <View style={styles.metaStatusBox}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Meta Atual Alcançada:</Text>
                  <Text style={styles.metaValue}>{resultado.metaAtual}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Próximo Alvo de Vendas:</Text>
                  <Text style={styles.metaValue}>{resultado.proxMeta}</Text>
                </View>
                <View
                  style={[
                    styles.metaRow,
                    { borderBottomWidth: 0, paddingBottom: 0 },
                  ]}
                >
                  <Text style={styles.metaLabel}>
                    Faltam para Próxima Meta:
                  </Text>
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
                  name="checkmark-circle"
                  size={20}
                  color="#0F172A"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.saveBtnText}>Salvar Motor de Cálculo</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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

  dadosReaisBox: {
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.3)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  dadosReaisTitle: {
    color: "#0EA5E9",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  dadosReaisNumber: { color: "#F8FAFC", fontSize: 26, fontWeight: "800" },
  dadosReaisLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },

  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
    marginLeft: 4,
  },

  carousel: { marginBottom: 20, flexGrow: 0 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E293B",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  chipActive: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  chipText: { color: "#94A3B8", fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: "#10B981" },

  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },

  inputGroup: { marginBottom: 14 },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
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
    fontSize: 15,
  },
  helperText: {
    color: "#64748B",
    fontSize: 11,
    fontStyle: "italic",
    marginTop: 6,
    marginLeft: 2,
  },

  calcBtn: {
    flexDirection: "row",
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.3)",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  calcBtnText: { color: "#0EA5E9", fontWeight: "700", fontSize: 15 },

  resultContainer: { marginTop: 10 },
  resultCardsRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  resultCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  resValue: { fontSize: 22, fontWeight: "800", marginBottom: 4 },
  resDesc: { color: "#64748B", fontSize: 11, textAlign: "center" },

  metaStatusBox: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 16,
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
  metaLabel: { color: "#94A3B8", fontSize: 13 },
  metaValue: { color: "#F8FAFC", fontSize: 13, fontWeight: "700" },

  saveBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { color: "#0F172A", fontWeight: "800", fontSize: 15 },
});
