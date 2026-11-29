import { createHash } from "node:crypto";

// Words that carry no meaning in an interview prompt. "Explain the event loop"
// and "How does the JS event loop work?" should reduce to the same tokens.
const STOPWORDS = new Set(
  `a an the and or but if then else of to in on at by for with without from into onto over under
  about as is are was were be been being am do does did done doing have has had having can could
  should would will shall may might must it its this that these those there here which who whom
  whose what when where why how you your yours we our i me my they them their he she his her
  explain describe discuss tell walk through talk me us give example examples difference differences
  between versus vs compare comparison work works working mean means meaning use used using
  write implement build create design make code develop show handle handled handling approach
  some any all each every other another more most less least very just also only so such
  same different own one two three way ways like etc e g eg ie please question questions
  scenario suppose say lets let would youve youd youll id ive
  js javascript frontend web app application`
    .split(/\s+/)
    .filter(Boolean),
);

const ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  reactjs: "react",
  nextjs: "next",
  "next.js": "next",
  rsc: "server-components",
  a11y: "accessibility",
  ui: "interface",
  fe: "frontend",
  "front-end": "frontend",
};

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`"'’“”]/g, "")
    .replace(/[^a-z0-9+#.\- ]+/g, " ")
    .replace(/(?<!\w)[.\-]|[.\-](?!\w)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stem(word: string): string {
  if (word.length <= 4) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.endsWith("ing") && word.length > 6) return word.slice(0, -3);
  if (word.endsWith("ed") && word.length > 5) return word.slice(0, -2);
  if (word.endsWith("es") && /(ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function tokens(text: string): string[] {
  const out: string[] = [];
  for (const raw of normalize(text).split(" ")) {
    if (!raw || STOPWORDS.has(raw)) continue;
    const w = ALIASES[raw] ?? raw;
    out.push(stem(w));
  }
  return out;
}

export function tokenSet(text: string): Set<string> {
  return new Set(tokens(text));
}

/** Stable identity for exact-duplicate detection (order-insensitive). */
export function fingerprint(text: string): string {
  const key = [...tokenSet(text)].sort().join(" ") || normalize(text);
  return createHash("sha1").update(key).digest("hex");
}

export function questionId(fp: string): string {
  return "q_" + fp.slice(0, 8);
}

function trigrams(s: string): Set<string> {
  const padded = `  ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  return out;
}

function intersectionSize<T>(a: Set<T>, b: Set<T>) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}

export type SimilarityBreakdown = {
  score: number;
  jaccard: number;
  containment: number;
  dice: number;
};

/**
 * 0..1 similarity between two question texts.
 * - jaccard: shared meaningful words / all meaningful words
 * - containment: shared / smaller set (short prompt inside a longer one)
 * - dice: character trigrams on the stop-word-stripped text (catches spelling variants)
 */
export function similarity(a: string, b: string): SimilarityBreakdown {
  const A = tokenSet(a);
  const B = tokenSet(b);
  if (A.size === 0 || B.size === 0) return { score: 0, jaccard: 0, containment: 0, dice: 0 };
  const inter = intersectionSize(A, B);
  const jaccard = inter / (A.size + B.size - inter);
  const containment = inter / Math.min(A.size, B.size);
  const ta = trigrams([...A].sort().join(" "));
  const tb = trigrams([...B].sort().join(" "));
  const dice = (2 * intersectionSize(ta, tb)) / (ta.size + tb.size);
  // Containment alone over-matches tiny prompts ("Design a feed"), so damp it.
  const damp = Math.min(A.size, B.size) <= 2 ? 0.7 : 0.85;
  const score = Math.max(jaccard, containment * damp, dice * 0.95);
  return { score, jaccard, containment, dice };
}

export const AUTO_DUPLICATE = 0.8;
export const NEEDS_REVIEW = 0.55;

export function verdict(s: SimilarityBreakdown): "duplicate" | "review" | "new" {
  if (s.jaccard >= AUTO_DUPLICATE || s.score >= 0.92) return "duplicate";
  if (s.score >= NEEDS_REVIEW) return "review";
  return "new";
}

/** FTS5 MATCH expression (OR of meaningful tokens) for candidate retrieval. */
export function ftsQuery(text: string): string | null {
  const t = [...tokenSet(text)].filter((w) => /^[a-z0-9]+$/.test(w) && w.length > 1);
  if (t.length === 0) return null;
  return t.map((w) => `"${w}"*`).join(" OR ");
}
