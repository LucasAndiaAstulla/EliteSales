import * as SQLite from "expo-sqlite";

export const db = SQLite.openDatabaseSync("elitesales.db");

export const databaseInit = () => {
  try {
    // ATENÇÃO: Descomente para resetar o banco na primeira vez
    //db.execSync("DROP TABLE IF EXISTS xp_log;");
    //db.execSync('DROP TABLE IF EXISTS conquistas;');
    //db.execSync('DROP TABLE IF EXISTS despesas;');
    //db.execSync('DROP TABLE IF EXISTS historico_vendas;');
    //db.execSync('DROP TABLE IF EXISTS leads;');
    //db.execSync('DROP TABLE IF EXISTS produtos;');
    //db.execSync('DROP TABLE IF EXISTS metas;');
    //db.execSync('DROP TABLE IF EXISTS configuracoes;');
    //db.execSync('DROP TABLE IF EXISTS relatorios_diarios;');

    db.execSync(`
      PRAGMA foreign_keys = ON;

      -- CONFIGURAÇÕES (Com a nova coluna 'motor_financeiro' para guardar o JSON)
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

      CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_produto TEXT NOT NULL,
        valor_base REAL DEFAULT 0.0,
        tipo_comissao TEXT DEFAULT 'fixo',
        valor_comissao REAL DEFAULT 0.0,
        acelerador_qtd INTEGER DEFAULT 0,
        acelerador_valor REAL DEFAULT 0.0,
        is_main INTEGER DEFAULT 0,
        conta_para_meta INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS metas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_meta TEXT NOT NULL,
        vendas_requeridas INTEGER NOT NULL,
        is_active INTEGER DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT,
        telefone TEXT,
        produto_id INTEGER,
        status_termometro TEXT,
        observacoes TEXT,
        data_cadastro TEXT DEFAULT (datetime('now', 'localtime'))
      );

      CREATE TABLE IF NOT EXISTS historico_vendas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        produto_id INTEGER,
        valor_venda REAL,
        comissao_ganha REAL,
        data_venda TEXT DEFAULT (date('now', 'localtime'))
      );

      CREATE TABLE IF NOT EXISTS despesas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        descricao TEXT NOT NULL,
        valor REAL NOT NULL,
        data_registro TEXT DEFAULT (date('now', 'localtime'))
      );

      CREATE TABLE IF NOT EXISTS relatorios_diarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_registro TEXT UNIQUE DEFAULT (date('now', 'localtime')),
        vendas_fechadas INTEGER DEFAULT 0,
        desafios TEXT,
        pendencias TEXT,
        humor TEXT DEFAULT 'normal'
      );

      CREATE TABLE IF NOT EXISTS xp_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        acao TEXT NOT NULL,
        pontos INTEGER NOT NULL,
        data_registro TEXT DEFAULT (datetime('now', 'localtime'))
      );

      CREATE TABLE IF NOT EXISTS conquistas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo_trofeu TEXT NOT NULL UNIQUE,
        data_desbloqueio TEXT DEFAULT (datetime('now', 'localtime'))
      );
    `);

    console.log(
      "[SQLite] Banco atualizado com suporte ao Motor Financeiro JSON!",
    );
  } catch (error) {
    console.error("[SQLite] Erro ao atualizar tabelas:", error);
  }
};
