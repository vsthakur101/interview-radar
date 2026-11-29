"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import type { Status } from "@/lib/queries";

const STATUSES: Status[] = ["new", "practiced", "confident", "revisit"];

function touch() {
  revalidatePath("/", "layout");
}

export async function setStatus(id: string, status: Status) {
  if (!STATUSES.includes(status)) throw new Error("bad status");
  getDb()
    .prepare(
      `INSERT INTO progress (question_id, status, last_reviewed_at, updated_at)
       VALUES (?, ?, CASE WHEN ? = 'new' THEN NULL ELSE datetime('now') END, datetime('now'))
       ON CONFLICT(question_id) DO UPDATE SET status = excluded.status,
         last_reviewed_at = CASE WHEN excluded.status = 'new' THEN progress.last_reviewed_at ELSE datetime('now') END,
         updated_at = datetime('now')`,
    )
    .run(id, status, status);
  touch();
}

/** Self-rating from practice mode (1–5). Maps to a status and bumps the review count. */
export async function rate(id: string, confidence: number) {
  const c = Math.max(1, Math.min(5, Math.round(confidence)));
  const status: Status = c <= 2 ? "revisit" : c >= 4 ? "confident" : "practiced";
  getDb()
    .prepare(
      `INSERT INTO progress (question_id, status, confidence, review_count, last_reviewed_at, updated_at)
       VALUES (?, ?, ?, 1, datetime('now'), datetime('now'))
       ON CONFLICT(question_id) DO UPDATE SET status = excluded.status, confidence = excluded.confidence,
         review_count = progress.review_count + 1, last_reviewed_at = datetime('now'), updated_at = datetime('now')`,
    )
    .run(id, status, c);
  touch();
}

export async function toggleBookmark(id: string) {
  const db = getDb();
  const has = db.prepare(`SELECT 1 FROM bookmarks WHERE question_id = ?`).get(id);
  if (has) db.prepare(`DELETE FROM bookmarks WHERE question_id = ?`).run(id);
  else db.prepare(`INSERT INTO bookmarks (question_id) VALUES (?)`).run(id);
  touch();
}

export async function saveNote(id: string, body: string) {
  const db = getDb();
  if (!body.trim()) db.prepare(`DELETE FROM notes WHERE question_id = ?`).run(id);
  else
    db.prepare(
      `INSERT INTO notes (question_id, body, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(question_id) DO UPDATE SET body = excluded.body, updated_at = datetime('now')`,
    ).run(id, body.slice(0, 20000));
}

export async function saveReadingState(rel: string, page: number | null, position: number | null) {
  getDb()
    .prepare(
      `INSERT INTO reading_state (path, page, position, updated_at) VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(path) DO UPDATE SET page = excluded.page, position = excluded.position, updated_at = datetime('now')`,
    )
    .run(rel, page, position);
}
