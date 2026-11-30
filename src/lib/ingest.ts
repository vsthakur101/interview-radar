import fs from "node:fs";
import type Database from "better-sqlite3";
import { clearContent, insertQuestion, saveBatches } from "./db";
import { batchesOf, parseBatchLabels, parseDay, renderDay } from "./daymd";
import { dayFile, paths } from "./paths";
import { CandidateSchema, type Candidate, type Question } from "./schema";
import { fingerprint, ftsQuery, questionId, similarity, verdict, type SimilarityBreakdown } from "./similarity";

export type Match = { id: string; text: string; day: string; sim: SimilarityBreakdown };
export type Decision = {
  candidate: Candidate;
  fingerprint: string;
  verdict: "new" | "duplicate" | "review" | "accepted";
  reason: string;
  matches: Match[];
};

type Row = { id: string; text: string; day: string };

function candidatesFor(d: Database.Database, text: string): Row[] {
  const q = ftsQuery(text);
  if (!q) return [];
  return d
    .prepare(
      `SELECT q.id, q.text, q.day FROM questions_fts f JOIN questions q ON q.id = f.id
       WHERE questions_fts MATCH ? ORDER BY bm25(questions_fts, 0, 5, 1, 0.2) LIMIT 25`,
    )
    .all(q) as Row[];
}

export function assess(d: Database.Database, input: unknown[]): Decision[] {
  const out: Decision[] = [];
  const batch: { fp: string; text: string }[] = [];
  const byFp = d.prepare(`SELECT id, text, day FROM questions WHERE fingerprint = ?`);

  input.forEach((raw, i) => {
    const parsed = CandidateSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Candidate #${i + 1} is invalid:\n${parsed.error.issues.map((x) => `  ${x.path.join(".")}: ${x.message}`).join("\n")}`);
    }
    const c = parsed.data;
    const fp = fingerprint(c.text);

    const exact = byFp.get(fp) as Row | undefined;
    if (exact) {
      out.push({ candidate: c, fingerprint: fp, verdict: "duplicate", reason: "exact match", matches: [{ ...exact, sim: similarity(c.text, exact.text) }] });
      return;
    }

    const pool: Row[] = [...candidatesFor(d, c.text), ...batch.map((b) => ({ id: "(this batch)", text: b.text, day: "inbox" }))];
    const matches = pool
      .map((r) => ({ ...r, sim: similarity(c.text, r.text) }))
      .sort((a, b) => b.sim.score - a.sim.score)
      .slice(0, 3);

    if (batch.some((b) => b.fp === fp)) {
      out.push({ candidate: c, fingerprint: fp, verdict: "duplicate", reason: "repeated in this batch", matches });
      return;
    }

    const best = matches[0];
    let v: Decision["verdict"] = best ? verdict(best.sim) : "new";
    let reason = best ? `best ${best.sim.score.toFixed(2)} vs ${best.id}` : "no similar questions";
    if (v !== "new" && (c.force || c.variantOf)) {
      v = "accepted";
      reason += c.variantOf ? ` — accepted as variant of ${c.variantOf}` : " — accepted after review";
    }
    out.push({ candidate: c, fingerprint: fp, verdict: v, reason, matches });
    if (v === "new" || v === "accepted") batch.push({ fp, text: c.text });
  });
  return out;
}

export function readDayFile(day: string): Question[] {
  return readDay(day).questions;
}

export function readDay(day: string): { questions: Question[]; labels: Record<number, string> } {
  const file = dayFile(day);
  if (!fs.existsSync(file)) return { questions: [], labels: {} };
  const src = fs.readFileSync(file, "utf8");
  return { questions: parseDay(day, src), labels: parseBatchLabels(src) };
}

export function commit(
  d: Database.Database,
  day: string,
  decisions: Decision[],
  opts: { label?: string; now?: Date } = {},
) {
  const accepted = decisions.filter((x) => x.verdict === "new" || x.verdict === "accepted");
  const { questions: existing, labels } = readDay(day);
  let pos = existing.reduce((m, q) => Math.max(m, q.position), -1) + 1;
  const batch = existing.reduce((m, q) => Math.max(m, q.batch), 0) + 1;
  const addedAt = (opts.now ?? new Date()).toISOString();
  if (opts.label) labels[batch] = opts.label;
  const taken = new Set((d.prepare(`SELECT id FROM questions`).all() as { id: string }[]).map((r) => r.id));

  const fresh: Question[] = accepted.map((x) => {
    let id = questionId(x.fingerprint);
    for (let n = 2; taken.has(id); n++) id = questionId(x.fingerprint) + "-" + n;
    taken.add(id);
    const c = { ...x.candidate };
    delete c.force;
    return { ...c, id, fingerprint: x.fingerprint, day, position: pos++, batch, addedAt };
  });

  if (fresh.length === 0) return { written: 0, file: dayFile(day), batch: null };

  const all = [...existing, ...fresh];
  fs.mkdirSync(paths.daily, { recursive: true });
  d.transaction(() => {
    for (const q of fresh) insertQuestion(d, q);
    saveBatches(d, day, batchesOf(all, labels));
  })();
  fs.writeFileSync(dayFile(day), renderDay(day, all, labels));
  return { written: fresh.length, file: dayFile(day), batch };
}

export function listDayFiles(): string[] {
  if (!fs.existsSync(paths.daily)) return [];
  return fs
    .readdirSync(paths.daily)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
    .map((f) => f.slice(0, 10))
    .sort();
}

export function reindex(d: Database.Database) {
  const days = [...(fs.existsSync(paths.baseline) ? ["baseline"] : []), ...listDayFiles()];
  let count = 0;
  d.transaction(() => {
    clearContent(d);
    for (const day of days) {
      const { questions, labels } = readDay(day);
      for (const q of questions) {
        insertQuestion(d, q);
        count++;
      }
      saveBatches(d, day, batchesOf(questions, labels));
    }
  })();
  return { days: days.length, questions: count };
}
