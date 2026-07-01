import * as SQLite from "expo-sqlite";

export const db = SQLite.openDatabaseSync("elitesales.db");

export const databaseInit = () => {
  try {
    // ATENÇÃO: Deixe descomentado na primeira vez que rodar para resetar o banco.
    // Depois que o app abrir com sucesso, coloque // na frente dessas 4 linhas para não apagar seus dados no futuro!
    //db.execSync('DROP TABLE IF EXISTS historico_vendas;');
    //db.execSync('DROP TABLE IF EXISTS leads;');
    //db.execSync('DROP TABLE IF EXISTS produtos;');
    //db.execSync('DROP TABLE IF EXISTS configuracoes;');

    db.execSync(`
      PRAGMA foreign_keys = ON;

      -- 1. CONFIGURAÇÕES GERAIS
      CREATE TABLE IF NOT EXISTS configuracoes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_usuario TEXT DEFAULT 'Consultor',
        nicho_mercado TEXT DEFAULT 'Geral',
        notificacoes INTEGER DEFAULT 1,
        dark_mode INTEGER DEFAULT 1,
        dias_ciclo INTEGER DEFAULT 30
      );

      -- 2. PRODUTOS E SERVIÇOS
      CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_produto TEXT NOT NULL,
        valor_base REAL DEFAULT 0.0,
        porcentagem_comissao REAL DEFAULT 0.0,
        is_main INTEGER DEFAULT 0,
        conta_para_meta INTEGER DEFAULT 1
      );

      -- 3. METAS DINÂMICAS
      CREATE TABLE IF NOT EXISTS metas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome_meta TEXT NOT NULL,
        vendas_requeridas INTEGER NOT NULL,
        vendas_atuais INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1
      );

      -- 4. LEADS (CRM LOCAL)
      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT,
        telefone TEXT,
        produto_id INTEGER,
        status_termometro TEXT,
        observacoes TEXT,
        data_cadastro TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (produto_id) REFERENCES produtos (id) ON DELETE SET NULL
      );

      -- 5. HISTÓRICO DE VENDAS
      CREATE TABLE IF NOT EXISTS historico_vendas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        produto_id INTEGER,
        valor_venda REAL,
        comissao_ganha REAL,
        data_venda TEXT DEFAULT (date('now', 'localtime')),
        FOREIGN KEY (produto_id) REFERENCES produtos (id)
      );

      -- 6. RELATÓRIOS DIÁRIOS
      CREATE TABLE IF NOT EXISTS relatorios_diarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_registro TEXT UNIQUE DEFAULT (date('now', 'localtime')),
        novos_leads INTEGER DEFAULT 0,
        reunioes INTEGER DEFAULT 0,
        propostas INTEGER DEFAULT 0,
        follow_ups INTEGER DEFAULT 0,
        vendas_fechadas INTEGER DEFAULT 0,
        desafios TEXT,
        pendencias TEXT,
        humor TEXT DEFAULT 'normal'
      );
    `);

    console.log("[SQLite] Tabelas atualizadas com sucesso!");
  } catch (error) {
    console.error("[SQLite] Erro ao atualizar tabelas:", error);
  }
};
