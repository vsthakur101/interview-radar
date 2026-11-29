// Read/write the dated markdown files — the source of truth for content.
// Each question carries a one-line JSON comment so the file can be re-indexed
// losslessly, while staying pleasant to read in any markdown viewer.

import { CATEGORIES, categoryOf, categoryOrder } from "./taxonomy";
import type { Question } from "./schema";

const DIFF_LABEL = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function prettyDate(day: string): string {
  if (day === "baseline") return "Baseline — evergreen questions";
  const d = new Date(day + "T00:00:00");
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function sortQuestions(qs: Question[]): Question[] {
  return [...qs].sort(
    (a, b) => categoryOrder(a.category) - categoryOrder(b.category) || a.position - b.position,
  );
}

export function renderDay(day: string, questions: Question[]): string {
  const qs = sortQuestions(questions);
  const tags = [...new Set(qs.flatMap((q) => q.tags))].sort();
  const sources = new Set(qs.flatMap((q) => q.sources.map((s) => s.url)));
  const companies = [...new Set(qs.flatMap((q) => q.companies))].sort();
  const out: string[] = [];

  out.push("---");
  out.push(`date: ${day}`);
  out.push(`count: ${qs.length}`);
  out.push(`sources: ${sources.size}`);
  out.push(`tags: [${tags.join(", ")}]`);
  if (companies.length) out.push(`companies: [${companies.map((c) => JSON.stringify(c)).join(", ")}]`);
  out.push("---");
  out.push("");
  out.push(
    day === "baseline"
      ? "# Baseline — evergreen senior frontend questions"
      : `# Interview Questions — ${prettyDate(day)}`,
  );
  out.push("");
  out.push(
    `> ${qs.length} questions · ${sources.size} sources` +
      (companies.length ? ` · reported at ${companies.slice(0, 8).join(", ")}` : ""),
  );

  let n = 0;
  for (const cat of CATEGORIES) {
    const inCat = qs.filter((q) => q.category === cat.id);
    if (!inCat.length) continue;
    out.push("");
    out.push(`## ${cat.label}`);
    for (const q of inCat) {
      n++;
      const meta = {
        id: q.id,
        fp: q.fingerprint,
        category: q.category,
        type: q.type,
        difficulty: q.difficulty,
        tags: q.tags,
        companies: q.companies,
        reportedAt: q.reportedAt,
        sources: q.sources,
        variantOf: q.variantOf,
        position: q.position,
      };
      out.push("");
      out.push(`### ${n}. ${q.text.replace(/\s*\n\s*/g, " ")}`);
      out.push(`<!-- q ${JSON.stringify(meta).replace(/-->/g, "--\\u003e")} -->`);
      out.push("");
      if (q.context) {
        for (const line of q.context.trim().split("\n")) out.push(`> ${line}`.trimEnd());
        out.push("");
      }
      const bits = [
        q.tags.map((t) => "`" + t + "`").join(" "),
        `**${DIFF_LABEL[q.difficulty]}**`,
        q.type,
      ];
      if (q.companies.length) bits.push(`Seen at: ${q.companies.join(", ")}`);
      if (q.reportedAt) bits.push(`Reported: ${q.reportedAt}`);
      bits.push(q.sources.map((s, i) => `[source${q.sources.length > 1 ? " " + (i + 1) : ""}](${s.url})`).join(" "));
      out.push(bits.join(" · "));
      out.push("");
      out.push("<details>");
      out.push("<summary>Answer pointers</summary>");
      out.push("");
      out.push(q.pointers.trim());
      out.push("");
      out.push("</details>");
    }
  }
  out.push("");
  return out.join("\n");
}

type Meta = Omit<Question, "text" | "context" | "pointers" | "day" | "fingerprint"> & { fp: string };

export function parseDay(day: string, source: string): Question[] {
  const lines = source.split("\n");
  const out: Question[] = [];
  let cur: { text: string; meta?: Meta; context: string[]; pointers: string[] } | null = null;
  let state: "none" | "head" | "details" = "none";

  const flush = () => {
    if (cur?.meta) {
      const m = cur.meta;
      out.push({
        id: m.id,
        fingerprint: m.fp,
        day,
        position: m.position ?? out.length,
        text: cur.text,
        context: cur.context.length ? cur.context.join("\n").trim() : undefined,
        category: m.category,
        type: m.type,
        difficulty: m.difficulty,
        tags: m.tags ?? [],
        companies: m.companies ?? [],
        reportedAt: m.reportedAt,
        sources: m.sources ?? [],
        variantOf: m.variantOf,
        pointers: cur.pointers.join("\n").trim(),
      });
    }
    cur = null;
    state = "none";
  };

  for (const line of lines) {
    if (state === "details") {
      if (line.trim() === "</details>") {
        flush();
        continue;
      }
      if (/^<summary>.*<\/summary>$/.test(line.trim())) continue;
      cur!.pointers.push(line);
      continue;
    }
    if (line.startsWith("### ")) {
      flush();
      cur = { text: line.replace(/^###\s+(\d+\.\s+)?/, "").trim(), context: [], pointers: [] };
      state = "head";
      continue;
    }
    if (!cur) continue;
    const m = line.match(/^<!-- q (.*) -->\s*$/);
    if (m) {
      cur.meta = JSON.parse(m[1]);
      continue;
    }
    if (line.startsWith(">")) {
      cur.context.push(line.replace(/^>\s?/, ""));
      continue;
    }
    if (line.trim() === "<details>") {
      state = "details";
      continue;
    }
  }
  flush();
  return out;
}

export function categoryLabel(id: string) {
  return categoryOf(id).label;
}
