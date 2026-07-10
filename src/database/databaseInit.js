import * as SQLite from "expo-sqlite";

export const db = SQLite.openDatabaseSync("elitesales.db");

export const databaseInit = () => {
  try {
    // Habilita o uso de chaves estrangeiras (Relacionamentos entre tabelas)
    db.execSync("PRAGMA foreign_keys = ON;");

    // Busca a versão atual do banco de dados no dispositivo do usuário
    const result = db.getFirstSync("PRAGMA user_version");
    let currentDbVersion = result.user_version;

    console.log(`[SQLite] Versão atual do banco local: v${currentDbVersion}`);

    // =========================================================================
    // MIGRAÇÃO 0 -> 1: INSTALAÇÃO INICIAL DO APLICATIVO
    // =========================================================================
    if (currentDbVersion === 0) {
      console.log(
        "[SQLite] Instalando banco de dados pela primeira vez (v1)...",
      );

      db.execSync(`
        -- 1. CONFIGURAÇÕES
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

        -- 2. PRODUTOS E REGRAS FINANCEIRAS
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

        -- 3. METAS DINÂMICAS
        CREATE TABLE IF NOT EXISTS metas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome_meta TEXT NOT NULL,
          vendas_requeridas INTEGER NOT NULL,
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
          data_cadastro TEXT DEFAULT (datetime('now', 'localtime'))
        );

        -- 5. HISTÓRICO DE VENDAS
        CREATE TABLE IF NOT EXISTS historico_vendas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          produto_id INTEGER,
          valor_venda REAL,
          comissao_ganha REAL,
          data_venda TEXT DEFAULT (date('now', 'localtime'))
        );

        -- 6. DESPESAS / CUSTOS (Para Perfil Autônomo)
        CREATE TABLE IF NOT EXISTS despesas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          descricao TEXT NOT NULL,
          valor REAL NOT NULL,
          data_registro TEXT DEFAULT (date('now', 'localtime'))
        );

        -- 7. RELATÓRIOS DIÁRIOS
        CREATE TABLE IF NOT EXISTS relatorios_diarios (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          data_registro TEXT UNIQUE DEFAULT (date('now', 'localtime')),
          vendas_fechadas INTEGER DEFAULT 0,
          desafios TEXT,
          pendencias TEXT,
          humor TEXT DEFAULT 'normal'
        );

        -- 8. SISTEMA DE XP E GAMIFICAÇÃO
        CREATE TABLE IF NOT EXISTS xp_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          acao TEXT NOT NULL,
          pontos INTEGER NOT NULL,
          data_registro TEXT DEFAULT (datetime('now', 'localtime'))
        );

        -- 9. CONQUISTAS DESBLOQUEADAS (Sala de Troféus)
        CREATE TABLE IF NOT EXISTS conquistas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          codigo_trofeu TEXT NOT NULL UNIQUE,
          data_desbloqueio TEXT DEFAULT (datetime('now', 'localtime'))
        );
      `);

      // Atualiza a versão do banco para 1, para que este bloco nunca mais rode neste celular!
      db.execSync("PRAGMA user_version = 1;");
      currentDbVersion = 1;
      console.log("[SQLite] Banco atualizado para v1 com sucesso!");
    }

    // =========================================================================
    // MIGRAÇÕES FUTURAS (Exemplo de como faremos mais para frente)
    // =========================================================================
    /*
    if (currentDbVersion === 1) {
      console.log("[SQLite] Aplicando atualização v1 -> v2...");
      // Se futuramente quisermos adicionar uma foto de perfil, faremos assim:
      db.execSync('ALTER TABLE configuracoes ADD COLUMN foto_perfil TEXT;');
      db.execSync('PRAGMA user_version = 2;');
      currentDbVersion = 2;
    }
    */
  } catch (error) {
    console.error("[SQLite] Erro crítico na estruturação do banco:", error);
  }
};
