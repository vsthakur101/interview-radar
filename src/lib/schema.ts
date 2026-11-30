import { z } from "zod";
import { CATEGORY_IDS, DIFFICULTIES, QUESTION_TYPES, TAGS } from "./taxonomy";

export const SourceSchema = z.object({
  url: z.string().url(),
  title: z.string().min(1),
});

/** What Claude writes into content/inbox/<date>.json */
export const CandidateSchema = z.object({
  text: z.string().min(8),
  context: z.string().optional(),
  category: z.enum(CATEGORY_IDS),
  type: z.enum(QUESTION_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  tags: z.array(z.enum(TAGS)).min(1),
  companies: z.array(z.string().min(1)).default([]),
  reportedAt: z.string().optional(), // "2026-11" or "2026-11-12"
  sources: z.array(SourceSchema).min(1),
  pointers: z.string().min(20), // markdown
  /** Set after review when a near-match is a genuinely different question. */
  variantOf: z.string().optional(),
  /** Set after review to accept a "review"-band candidate as new. */
  force: z.boolean().optional(),
});
export type Candidate = z.infer<typeof CandidateSchema>;

export const InboxSchema = z.array(CandidateSchema);

/** A stored question (as written into / parsed from the day markdown). */
export type Question = Omit<Candidate, "force"> & {
  id: string;
  fingerprint: string;
  day: string; // YYYY-MM-DD or "baseline"
  position: number;
  /** Which collection run of that day added it (1, 2, …). */
  batch: number;
  /** ISO timestamp of the run. */
  addedAt?: string;
};

/** One collection run within a day. */
export type BatchInfo = { n: number; at?: string; label?: string; count: number };
