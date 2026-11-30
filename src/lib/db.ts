import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { paths } from "./paths";
import type { BatchInfo, Question } from "./schema";

const SCHEMA = `
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = DELETE;
PRAGMA foreign_keys = ON;

-- content (rebuildable from markdown via \`pnpm reindex\`)
CREATE TABLE IF NOT EXISTS questions (
  id           TEXT PRIMARY KEY,
  fingerprint  TEXT NOT NULL UNIQUE,
  text         TEXT NOT NULL,
  context      TEXT,
  category     TEXT NOT NULL,
  type         TEXT NOT NULL,
  difficulty   TEXT NOT NULL,
  day          TEXT NOT NULL,
  position     INTEGER NOT NULL,
  pointers     TEXT NOT NULL DEFAULT '',
  reported_at  TEXT,
  variant_of   TEXT,
  batch        INTEGER NOT NULL DEFAULT 1,
  added_at     TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS batches (
  day   TEXT NOT NULL,
  n     INTEGER NOT NULL,
  at    TEXT,
  label TEXT,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, n)
);
CREATE INDEX IF NOT EXISTS questions_day ON questions(day);
CREATE TABLE IF NOT EXISTS question_tags (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (question_id, tag)
);
CREATE INDEX IF NOT EXISTS question_tags_tag ON question_tags(tag);
CREATE TABLE IF NOT EXISTS question_companies (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  company TEXT NOT NULL,
  PRIMARY KEY (question_id, company)
);
CREATE TABLE IF NOT EXISTS question_sources (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  PRIMARY KEY (question_id, url)
);
CREATE VIRTUAL TABLE IF NOT EXISTS questions_fts USING fts5(
  id UNINDEXED, text, context, pointers, tokenize = 'porter unicode61'
);

-- your personal state (never touched by reindex)
CREATE TABLE IF NOT EXISTS progress (
  question_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'new',      -- new | practiced | confident | revisit
  confidence INTEGER,                      -- 1..5
  review_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS bookmarks (
  question_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notes (
  question_id TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reading_state (
  path TEXT PRIMARY KEY,
  page INTEGER,
  position REAL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

// One connection per process, kept across dev hot reloads. If the file on disk was
// replaced (e.g. deleted and rebuilt by a script), reopen instead of using a stale handle.
const CONN_VERSION = 3; // bump to force dev servers to reopen after connection-setting changes
const g = globalThis as unknown as { __radarDb?: { db: Database.Database; ino: number; v: number } };

export function getDb(): Database.Database {
  fs.mkdirSync(path.dirname(paths.db), { recursive: true });
  const ino = fs.existsSync(paths.db) ? fs.statSync(paths.db).ino : -1;
  if (g.__radarDb && g.__radarDb.ino === ino && g.__radarDb.v === CONN_VERSION) return g.__radarDb.db;
  g.__radarDb?.db.close();
  const db = new Database(paths.db);
  db.exec(SCHEMA);
  migrate(db);
  g.__radarDb = { db, ino: fs.statSync(paths.db).ino, v: CONN_VERSION };
  return db;
}

/** For tests / scripts that want an isolated DB. */
export function openDb(file: string): Database.Database {
  const d = new Database(file);
  d.exec(SCHEMA);
  migrate(d);
  return d;
}

/** Add columns introduced after a DB was first created. */
function migrate(d: Database.Database) {
  const cols = new Set((d.prepare(`PRAGMA table_info(questions)`).all() as { name: string }[]).map((c) => c.name));
  if (!cols.has("batch")) d.exec(`ALTER TABLE questions ADD COLUMN batch INTEGER NOT NULL DEFAULT 1`);
  if (!cols.has("added_at")) d.exec(`ALTER TABLE questions ADD COLUMN added_at TEXT`);
}

export function saveBatches(d: Database.Database, day: string, batches: BatchInfo[]) {
  d.prepare(`DELETE FROM batches WHERE day = ?`).run(day);
  const ins = d.prepare(`INSERT INTO batches (day, n, at, label, count) VALUES (?, ?, ?, ?, ?)`);
  for (const b of batches) ins.run(day, b.n, b.at ?? null, b.label ?? null, b.count);
}

export function insertQuestion(d: Database.Database, q: Question) {
  d.prepare(
    `INSERT INTO questions (id, fingerprint, text, context, category, type, difficulty, day, position, pointers, reported_at, variant_of, batch, added_at)
     VALUES (@id, @fingerprint, @text, @context, @category, @type, @difficulty, @day, @position, @pointers, @reportedAt, @variantOf, @batch, @addedAt)`,
  ).run({
    id: q.id, fingerprint: q.fingerprint, text: q.text, category: q.category, type: q.type,
    difficulty: q.difficulty, day: q.day, position: q.position, pointers: q.pointers,
    batch: q.batch ?? 1,
    addedAt: q.addedAt ?? null,
    context: q.context ?? null,
    reportedAt: q.reportedAt ?? null,
    variantOf: q.variantOf ?? null,
  });
  const tag = d.prepare(`INSERT OR IGNORE INTO question_tags VALUES (?, ?)`);
  for (const t of q.tags) tag.run(q.id, t);
  const co = d.prepare(`INSERT OR IGNORE INTO question_companies VALUES (?, ?)`);
  for (const c of q.companies) co.run(q.id, c);
  const src = d.prepare(`INSERT OR IGNORE INTO question_sources VALUES (?, ?, ?)`);
  for (const s of q.sources) src.run(q.id, s.url, s.title);
  d.prepare(`INSERT INTO questions_fts (id, text, context, pointers) VALUES (?, ?, ?, ?)`).run(
    q.id,
    q.text,
    q.context ?? "",
    q.pointers,
  );
}

export function clearContent(d: Database.Database) {
  d.exec(`DELETE FROM question_tags; DELETE FROM question_companies; DELETE FROM question_sources;
          DELETE FROM questions_fts; DELETE FROM questions; DELETE FROM batches;`);
}
