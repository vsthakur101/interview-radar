import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db";
import { dayKey, DAY_CUTOFF_HOURS, paths } from "./paths";
import type { BatchInfo, Question } from "./schema";
import { ftsQuery } from "./similarity";
import { categoryOrder } from "./taxonomy";

export type Status = "new" | "practiced" | "confident" | "revisit";

export type QuestionView = Question & {
  status: Status;
  confidence: number | null;
  reviewCount: number;
  lastReviewedAt: string | null;
  bookmarked: boolean;
  note: string | null;
};

type Row = {
  id: string; fingerprint: string; text: string; context: string | null; category: string; type: string;
  difficulty: string; day: string; position: number; pointers: string; reported_at: string | null;
  variant_of: string | null; batch: number; added_at: string | null; status: string | null; confidence: number | null; review_count: number | null;
  last_reviewed_at: string | null; bookmarked: number; note: string | null;
};

const SELECT = `
  SELECT q.*, p.status, p.confidence, p.review_count, p.last_reviewed_at,
         (b.question_id IS NOT NULL) AS bookmarked, n.body AS note
  FROM questions q
  LEFT JOIN progress p ON p.question_id = q.id
  LEFT JOIN bookmarks b ON b.question_id = q.id
  LEFT JOIN notes n ON n.question_id = q.id`;

function hydrate(rows: Row[]): QuestionView[] {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((r) => r.id);
  const ph = ids.map(() => "?").join(",");
  const group = <T extends { question_id: string }>(sql: string) => {
    const m = new Map<string, T[]>();
    for (const r of db.prepare(sql.replace("$IDS", ph)).all(...ids) as T[]) {
      const list = m.get(r.question_id) ?? [];
      list.push(r);
      m.set(r.question_id, list);
    }
    return m;
  };
  const tags = group<{ question_id: string; tag: string }>(`SELECT * FROM question_tags WHERE question_id IN ($IDS)`);
  const cos = group<{ question_id: string; company: string }>(`SELECT * FROM question_companies WHERE question_id IN ($IDS)`);
  const srcs = group<{ question_id: string; url: string; title: string }>(`SELECT * FROM question_sources WHERE question_id IN ($IDS)`);

  return rows.map((r) => ({
    id: r.id,
    fingerprint: r.fingerprint,
    text: r.text,
    context: r.context ?? undefined,
    category: r.category as Question["category"],
    type: r.type as Question["type"],
    difficulty: r.difficulty as Question["difficulty"],
    day: r.day,
    position: r.position,
    pointers: r.pointers,
    reportedAt: r.reported_at ?? undefined,
    variantOf: r.variant_of ?? undefined,
    batch: r.batch ?? 1,
    addedAt: r.added_at ?? undefined,
    tags: (tags.get(r.id) ?? []).map((t) => t.tag) as Question["tags"],
    companies: (cos.get(r.id) ?? []).map((c) => c.company),
    sources: (srcs.get(r.id) ?? []).map((s) => ({ url: s.url, title: s.title })),
    status: (r.status ?? "new") as Status,
    confidence: r.confidence,
    reviewCount: r.review_count ?? 0,
    lastReviewedAt: r.last_reviewed_at,
    bookmarked: !!r.bookmarked,
    note: r.note,
  }));
}

export type DaySummary = {
  day: string;
  count: number;
  done: number;
  categories: Record<string, number>;
  batches: (BatchInfo & { done: number; categories: Record<string, number> })[];
};

export function getDays(): DaySummary[] {
  const rows = getDb()
    .prepare(
      `SELECT q.day, q.batch, q.category, COUNT(*) n,
              SUM(CASE WHEN p.status IN ('practiced','confident') THEN 1 ELSE 0 END) done
       FROM questions q LEFT JOIN progress p ON p.question_id = q.id
       GROUP BY q.day, q.batch, q.category`,
    )
    .all() as { day: string; batch: number; category: string; n: number; done: number }[];
  const meta = new Map(
    (getDb().prepare(`SELECT day, n, at, label FROM batches`).all() as { day: string; n: number; at: string | null; label: string | null }[]).map(
      (b) => [`${b.day}#${b.n}`, b],
    ),
  );
  const m = new Map<string, DaySummary>();
  for (const r of rows) {
    const d = m.get(r.day) ?? { day: r.day, count: 0, done: 0, categories: {}, batches: [] };
    d.count += r.n;
    d.done += r.done;
    d.categories[r.category] = (d.categories[r.category] ?? 0) + r.n;
    let b = d.batches.find((x) => x.n === r.batch);
    if (!b) {
      const bm = meta.get(`${r.day}#${r.batch}`);
      b = { n: r.batch, count: 0, done: 0, categories: {}, at: bm?.at ?? undefined, label: bm?.label ?? undefined };
      d.batches.push(b);
    }
    b.count += r.n;
    b.done += r.done;
    b.categories[r.category] = (b.categories[r.category] ?? 0) + r.n;
    m.set(r.day, d);
  }
  for (const d of m.values()) d.batches.sort((a, b) => a.n - b.n);
  return [...m.values()].sort((a, b) => (a.day === "baseline" ? 1 : b.day === "baseline" ? -1 : b.day.localeCompare(a.day)));
}

export function getDayQuestions(day: string): QuestionView[] {
  const rows = getDb().prepare(`${SELECT} WHERE q.day = ?`).all(day) as Row[];
  return hydrate(rows).sort(
    (a, b) => categoryOrder(a.category) - categoryOrder(b.category) || a.position - b.position,
  );
}

export function getQuestion(id: string): QuestionView | null {
  const row = getDb().prepare(`${SELECT} WHERE q.id = ?`).get(id) as Row | undefined;
  return row ? hydrate([row])[0] : null;
}

export function getSimilar(q: Question, limit = 5): QuestionView[] {
  const m = ftsQuery(q.text);
  if (!m) return [];
  const rows = getDb()
    .prepare(
      `${SELECT} JOIN questions_fts f ON f.id = q.id
       WHERE questions_fts MATCH ? AND q.id != ? ORDER BY bm25(questions_fts, 0, 5, 1, 0.5) LIMIT ?`,
    )
    .all(m, q.id, limit) as Row[];
  return hydrate(rows);
}

export type SearchParams = {
  q?: string;
  category?: string;
  type?: string;
  difficulty?: string;
  tag?: string;
  company?: string;
  status?: string;
  bookmarked?: boolean;
  sort?: "newest" | "oldest" | "relevance";
  limit?: number;
  offset?: number;
};

function toFts(q: string): string | null {
  const words = q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return null;
  return words.map((w) => `"${w}"*`).join(" ");
}

export function searchQuestions(p: SearchParams): { items: QuestionView[]; total: number } {
  const where: string[] = [];
  const args: unknown[] = [];
  let join = "";
  let order = "q.day DESC, q.position ASC";
  const fts = p.q ? toFts(p.q) : null;
  if (fts) {
    join = "JOIN questions_fts f ON f.id = q.id";
    where.push("questions_fts MATCH ?");
    args.push(fts);
    if (p.sort !== "newest" && p.sort !== "oldest") order = "bm25(questions_fts, 0, 6, 2, 1)";
  }
  if (p.sort === "oldest") order = "q.day ASC, q.position ASC";
  if (p.category) {
    where.push("q.category = ?");
    args.push(p.category);
  }
  if (p.type) {
    where.push("q.type = ?");
    args.push(p.type);
  }
  if (p.difficulty) {
    where.push("q.difficulty = ?");
    args.push(p.difficulty);
  }
  if (p.tag) {
    where.push("q.id IN (SELECT question_id FROM question_tags WHERE tag = ?)");
    args.push(p.tag);
  }
  if (p.company) {
    where.push("q.id IN (SELECT question_id FROM question_companies WHERE company = ?)");
    args.push(p.company);
  }
  if (p.status === "new") where.push("(p.status IS NULL OR p.status = 'new')");
  else if (p.status) {
    where.push("p.status = ?");
    args.push(p.status);
  }
  if (p.bookmarked) where.push("b.question_id IS NOT NULL");

  const base = `${SELECT} ${join} ${where.length ? "WHERE " + where.join(" AND ") : ""}`;
  const db = getDb();
  const total = (db.prepare(`SELECT COUNT(*) n FROM (${base})`).get(...args) as { n: number }).n;
  const rows = db
    .prepare(`${base} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...args, p.limit ?? 50, p.offset ?? 0) as Row[];
  return { items: hydrate(rows), total };
}

export function getFacets() {
  const db = getDb();
  return {
    tags: db.prepare(`SELECT tag AS name, COUNT(*) n FROM question_tags GROUP BY tag ORDER BY n DESC, tag`).all() as { name: string; n: number }[],
    companies: db.prepare(`SELECT company AS name, COUNT(*) n FROM question_companies GROUP BY company ORDER BY n DESC, company`).all() as { name: string; n: number }[],
    categories: db.prepare(`SELECT category AS name, COUNT(*) n FROM questions GROUP BY category`).all() as { name: string; n: number }[],
  };
}

export function getStats() {
  const db = getDb();
  const one = <T>(sql: string) => db.prepare(sql).get() as T;
  const total = one<{ n: number }>(`SELECT COUNT(*) n FROM questions`).n;
  const done = one<{ n: number }>(`SELECT COUNT(*) n FROM progress WHERE status IN ('practiced','confident')`).n;
  const confident = one<{ n: number }>(`SELECT COUNT(*) n FROM progress WHERE status = 'confident'`).n;
  const revisit = one<{ n: number }>(`SELECT COUNT(*) n FROM progress WHERE status = 'revisit'`).n;
  const bookmarks = one<{ n: number }>(`SELECT COUNT(*) n FROM bookmarks`).n;
  const reviewDays = (
    db.prepare(`SELECT DISTINCT date(last_reviewed_at, 'localtime', ?) d FROM progress WHERE last_reviewed_at IS NOT NULL ORDER BY d DESC`).all(`-${DAY_CUTOFF_HOURS} hours`) as { d: string }[]
  ).map((r) => r.d);
  return { total, done, confident, revisit, bookmarks, streak: streakFrom(reviewDays) };
}

function streakFrom(days: string[]): number {
  if (!days.length) return 0;
  const set = new Set(days);
  const d = new Date(dayKey() + "T12:00:00");
  const key = () => d.toLocaleDateString("en-CA");
  if (!set.has(key())) d.setDate(d.getDate() - 1); // not practiced yet today still keeps the streak
  let n = 0;
  while (set.has(key())) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Next question for practice: revisit first, then low confidence, then never seen, then stalest. */
export function nextPractice(opts: { category?: string; skip?: string[] } = {}): QuestionView | null {
  const where: string[] = [];
  const args: unknown[] = [];
  if (opts.category) {
    where.push("q.category = ?");
    args.push(opts.category);
  }
  if (opts.skip?.length) {
    where.push(`q.id NOT IN (${opts.skip.map(() => "?").join(",")})`);
    args.push(...opts.skip);
  }
  const row = getDb()
    .prepare(
      `${SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY
         CASE WHEN p.status = 'revisit' THEN 0
              WHEN p.status IS NULL OR p.status = 'new' THEN 2
              WHEN p.confidence <= 2 THEN 1
              ELSE 3 END,
         CASE WHEN p.last_reviewed_at IS NULL THEN 0 ELSE 1 END,
         julianday(p.last_reviewed_at) - (COALESCE(p.confidence, 3) * 2) ASC,
         q.day DESC, random()
       LIMIT 1`,
    )
    .get(...args) as Row | undefined;
  return row ? hydrate([row])[0] : null;
}

export type LibraryItem = { name: string; rel: string; kind: "pdf" | "md"; size: number; mtime: number; page: number | null };

export function listLibrary(): LibraryItem[] {
  if (!fs.existsSync(paths.library)) return [];
  const out: LibraryItem[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name.startsWith(".")) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(pdf|md|markdown)$/i.test(ent.name)) {
        const st = fs.statSync(full);
        const rel = path.relative(paths.library, full);
        out.push({ name: ent.name.replace(/\.(pdf|md|markdown)$/i, ""), rel, kind: /\.pdf$/i.test(ent.name) ? "pdf" : "md", size: st.size, mtime: st.mtimeMs, page: null });
      }
    }
  };
  walk(paths.library);
  const states = new Map(
    (getDb().prepare(`SELECT path, page FROM reading_state`).all() as { path: string; page: number | null }[]).map((r) => [r.path, r.page]),
  );
  for (const item of out) item.page = states.get(item.rel) ?? null;
  return out.sort((a, b) => b.mtime - a.mtime);
}

/** Resolve a library-relative path safely (no escaping the library folder). */
export function libraryFile(rel: string): string | null {
  const full = path.resolve(paths.library, rel);
  if (!full.startsWith(path.resolve(paths.library) + path.sep)) return null;
  return fs.existsSync(full) ? full : null;
}

export function getReadingState(rel: string): { page: number | null; position: number | null } {
  const r = getDb().prepare(`SELECT page, position FROM reading_state WHERE path = ?`).get(rel) as
    | { page: number | null; position: number | null }
    | undefined;
  return r ?? { page: null, position: null };
}
