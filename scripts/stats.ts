// pnpm stats — what the bank already covers, so the next run can fill the gaps.

import { getDb } from "../src/lib/db";
import { CATEGORIES } from "../src/lib/taxonomy";

const db = getDb();
const total = (db.prepare(`SELECT COUNT(*) n FROM questions`).get() as { n: number }).n;
const byCat = new Map(
  (db.prepare(`SELECT category, COUNT(*) n FROM questions GROUP BY category`).all() as { category: string; n: number }[]).map(
    (r) => [r.category, r.n],
  ),
);
const days = db.prepare(`SELECT day, COUNT(*) n FROM questions GROUP BY day ORDER BY day DESC LIMIT 10`).all() as {
  day: string;
  n: number;
}[];
const recent = db
  .prepare(
    `SELECT category, COUNT(*) n FROM questions WHERE day >= date('now','-7 days') AND day != 'baseline' GROUP BY category`,
  )
  .all() as { category: string; n: number }[];
const tags = db
  .prepare(`SELECT tag, COUNT(*) n FROM question_tags GROUP BY tag ORDER BY n DESC LIMIT 25`)
  .all() as { tag: string; n: number }[];
const companies = db
  .prepare(`SELECT company, COUNT(*) n FROM question_companies GROUP BY company ORDER BY n DESC LIMIT 20`)
  .all() as { company: string; n: number }[];
const sources = db
  .prepare(
    `SELECT substr(url, instr(url, '://') + 3, instr(substr(url, instr(url, '://') + 3), '/') - 1) host, COUNT(*) n
     FROM question_sources GROUP BY host ORDER BY n DESC LIMIT 15`,
  )
  .all() as { host: string; n: number }[];

console.log(`Total questions: ${total}\n`);
console.log("By category (all time · last 7 days):");
for (const c of CATEGORIES) {
  const n = byCat.get(c.id) ?? 0;
  const r = recent.find((x) => x.category === c.id)?.n ?? 0;
  console.log(`  ${c.label.padEnd(34)} ${String(n).padStart(4)} · ${r}${n < 5 ? "   ← thin" : ""}`);
}
console.log("\nRecent days:", days.map((d) => `${d.day} (${d.n})`).join(", ") || "none");
console.log("\nTop tags:", tags.map((t) => `${t.tag} ${t.n}`).join(", ") || "none");
console.log("Top companies:", companies.map((t) => `${t.company} ${t.n}`).join(", ") || "none");
console.log("Top sources:", sources.map((t) => `${t.host} ${t.n}`).join(", ") || "none");
