import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const DB_PATH = process.env.DB_PATH || path.join(dataDir, 'taxas.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS concelhos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  nome            TEXT NOT NULL UNIQUE,
  camara          TEXT,
  link            TEXT,
  utilizador_portal TEXT,
  dia_limite      INTEGER,            -- dia do mês seguinte até ao qual se declara/paga
  limite_noites   INTEGER NOT NULL DEFAULT 7, -- 0 = sem limite
  tarifa_alta     REAL NOT NULL DEFAULT 2,
  tarifa_baixa    REAL NOT NULL DEFAULT 1,
  inicio_alta     TEXT NOT NULL DEFAULT '04-01', -- MM-DD
  fim_alta        TEXT NOT NULL DEFAULT '10-31', -- MM-DD
  cor             TEXT,
  notas           TEXT,
  ordem           INTEGER NOT NULL DEFAULT 0,
  arquivado       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS casas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo        TEXT NOT NULL UNIQUE,  -- OBJ normalizado, ex: PT6800.156.1
  nome          TEXT NOT NULL,
  localidade    TEXT,
  concelho_id   INTEGER NOT NULL REFERENCES concelhos(id),
  ativa_desde   TEXT,                  -- YYYY-MM (opcional)
  arquivada     INTEGER NOT NULL DEFAULT 0,
  arquivada_em  TEXT,                  -- YYYY-MM-DD
  notas         TEXT,
  criada_em     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS importacoes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ficheiro      TEXT,
  importado_em  TEXT NOT NULL DEFAULT (datetime('now')),
  linhas        INTEGER NOT NULL DEFAULT 0,
  inseridas     INTEGER NOT NULL DEFAULT 0,
  atualizadas   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reservas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  numero        TEXT NOT NULL UNIQUE,  -- Reservation No.
  res_no        TEXT,
  codigo        TEXT NOT NULL,         -- N/Ref normalizado
  entrada       TEXT NOT NULL,         -- YYYY-MM-DD
  saida         TEXT NOT NULL,         -- YYYY-MM-DD
  noites        INTEGER NOT NULL,
  periodo       TEXT NOT NULL,         -- YYYY-MM (mês de entrada)
  estado        TEXT,                  -- Book-Stat.
  pax           INTEGER NOT NULL DEFAULT 0,
  adultos       INTEGER NOT NULL DEFAULT 0,
  criancas      INTEGER NOT NULL DEFAULT 0,
  bebes         INTEGER NOT NULL DEFAULT 0,
  tipo          TEXT,                  -- Company Type
  excluida      INTEGER NOT NULL DEFAULT 0,
  motivo_exclusao TEXT,
  editada       INTEGER NOT NULL DEFAULT 0,
  importacao_id INTEGER REFERENCES importacoes(id),
  original      TEXT                   -- linha original em JSON
);
CREATE INDEX IF NOT EXISTS idx_reservas_periodo ON reservas(periodo);
CREATE INDEX IF NOT EXISTS idx_reservas_codigo ON reservas(codigo);

CREATE TABLE IF NOT EXISTS declaracoes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  casa_id         INTEGER NOT NULL REFERENCES casas(id),
  periodo         TEXT NOT NULL,       -- YYYY-MM
  estado          TEXT NOT NULL DEFAULT 'pendente', -- pendente | declarado | pago
  data_declaracao TEXT,
  data_pagamento  TEXT,
  valor_pago      REAL,
  dormidas_declaradas INTEGER,
  referencia      TEXT,
  notas           TEXT,
  atualizado_em   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (casa_id, periodo)
);

CREATE TABLE IF NOT EXISTS configuracoes (
  chave TEXT PRIMARY KEY,
  valor TEXT
);
`);

// Migrações de esquema (bases de dados criadas com versões anteriores)
function adicionarColuna(tabela, coluna, tipo) {
  const existe = db.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === coluna);
  if (!existe) db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`);
}
adicionarColuna('concelhos', 'contacto', 'TEXT');

const defaults = {
  dias_aviso: '7',          // começa a avisar X dias antes do prazo
  periodo_inicial: '2026-11', // primeiro mês a controlar nos alertas
};
const insCfg = db.prepare('INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)');
for (const [k, v] of Object.entries(defaults)) insCfg.run(k, v);

export function getConfig() {
  const rows = db.prepare('SELECT chave, valor FROM configuracoes').all();
  return Object.fromEntries(rows.map((r) => [r.chave, r.valor]));
}

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
