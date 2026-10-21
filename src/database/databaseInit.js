import * as SQLite from "expo-sqlite";

export const db = SQLite.openDatabaseSync("elitesales.db");

export const databaseInit = () => {
  try {
    db.execSync("PRAGMA foreign_keys = ON;");
    const result = db.getFirstSync("PRAGMA user_version");
    let currentDbVersion = result.user_version;

    console.log(`[SQLite] Versão atual do banco local: v${currentDbVersion}`);

    // =========================================================================
    // MIGRAÇÃO 0 -> 1: INSTALAÇÃO INICIAL
    // =========================================================================
    if (currentDbVersion === 0) {
      console.log(
        "[SQLite] Instalando banco de dados pela primeira vez (v1)...",
      );
      db.execSync(`
        CREATE TABLE IF NOT EXISTS configuracoes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome_usuario TEXT DEFAULT 'Consultor',
          nicho_mercado TEXT DEFAULT 'Geral',
          notificacoes INTEGER DEFAULT 1,
          dark_mode INTEGER DEFAULT 1,
          dias_ciclo INTEGER DEFAULT 30,
          tipo_perfil TEXT DEFAULT 'comissionado',
          motor_financeiro TEXT DEFAULT '{}' 
        );
        CREATE TABLE IF NOT EXISTS produtos (id INTEGER PRIMARY KEY AUTOINCREMENT, nome_produto TEXT NOT NULL, valor_base REAL DEFAULT 0.0, tipo_comissao TEXT DEFAULT 'fixo', valor_comissao REAL DEFAULT 0.0, acelerador_qtd INTEGER DEFAULT 0, acelerador_valor REAL DEFAULT 0.0, is_main INTEGER DEFAULT 0, conta_para_meta INTEGER DEFAULT 1);
        CREATE TABLE IF NOT EXISTS metas (id INTEGER PRIMARY KEY AUTOINCREMENT, nome_meta TEXT NOT NULL, vendas_requeridas INTEGER NOT NULL, is_active INTEGER DEFAULT 1);
        CREATE TABLE IF NOT EXISTS leads (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, telefone TEXT, produto_id INTEGER, status_termometro TEXT, observacoes TEXT, data_cadastro TEXT DEFAULT (datetime('now', 'localtime')));
        CREATE TABLE IF NOT EXISTS historico_vendas (id INTEGER PRIMARY KEY AUTOINCREMENT, produto_id INTEGER, valor_venda REAL, comissao_ganha REAL, data_venda TEXT DEFAULT (date('now', 'localtime')));
        CREATE TABLE IF NOT EXISTS despesas (id INTEGER PRIMARY KEY AUTOINCREMENT, descricao TEXT NOT NULL, valor REAL NOT NULL, data_registro TEXT DEFAULT (date('now', 'localtime')));
        CREATE TABLE IF NOT EXISTS relatorios_diarios (id INTEGER PRIMARY KEY AUTOINCREMENT, data_registro TEXT UNIQUE DEFAULT (date('now', 'localtime')), vendas_fechadas INTEGER DEFAULT 0, desafios TEXT, pendencias TEXT, humor TEXT DEFAULT 'normal');
        CREATE TABLE IF NOT EXISTS xp_log (id INTEGER PRIMARY KEY AUTOINCREMENT, acao TEXT NOT NULL, pontos INTEGER NOT NULL, data_registro TEXT DEFAULT (datetime('now', 'localtime')));
        CREATE TABLE IF NOT EXISTS conquistas (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo_trofeu TEXT NOT NULL UNIQUE, data_desbloqueio TEXT DEFAULT (datetime('now', 'localtime')));
      `);
      db.execSync(
        `INSERT OR IGNORE INTO configuracoes (id, nome_usuario, nicho_mercado) VALUES (1, 'Consultor Elite', 'Vendas');`,
      );
      db.execSync("PRAGMA user_version = 1;");
      currentDbVersion = 1;
    }

    // =========================================================================
    // MIGRAÇÃO 1 -> 2: CORREÇÃO DE SALVAMENTO
    // =========================================================================
    if (currentDbVersion === 1) {
      db.execSync(
        `INSERT OR IGNORE INTO configuracoes (id, nome_usuario, nicho_mercado) VALUES (1, 'Consultor Elite', 'Vendas');`,
      );
      db.execSync("PRAGMA user_version = 2;");
      currentDbVersion = 2;
    }

    // =========================================================================
    // MIGRAÇÃO 2 -> 3: LÓGICA DO CICLO DE VENDAS E HISTÓRICO (NOVO!)
    // =========================================================================
    if (currentDbVersion === 2) {
      console.log(
        "[SQLite] Aplicando atualização v2 -> v3 (Gestão de Ciclos)...",
      );

      // 1. Adiciona a data de início do ciclo atual nas configurações
      db.execSync(
        "ALTER TABLE configuracoes ADD COLUMN data_inicio_ciclo TEXT;",
      );

      // Define a data de hoje para quem já tem o app instalado não ter o ciclo resetado do nada
      const hoje = new Date().toISOString().split("T")[0];
      db.execSync(
        `UPDATE configuracoes SET data_inicio_ciclo = '${hoje}' WHERE id = 1;`,
      );

      // 2. Cria a Tabela de Arquivo Morto (Onde ficam salvos os troféus dos meses anteriores)
      db.execSync(`
        CREATE TABLE IF NOT EXISTS historico_ciclos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          data_fechamento TEXT DEFAULT (date('now', 'localtime')),
          total_vendas INTEGER,
          total_comissao REAL,
          melhor_produto TEXT,
          dias_ciclo INTEGER
        );
      `);

      db.execSync("PRAGMA user_version = 3;");
      currentDbVersion = 3;
      console.log("[SQLite] Banco atualizado para v3! Ciclos ativados.");
    }
  } catch (error) {
    console.error("[SQLite] Erro crítico na estruturação do banco:", error);
  }
};
