// pnpm ingest [--dry-run] [--date YYYY-MM-DD] [--baseline] [--file path.json] [--label "DSA + tooling"]
// Reads content/inbox/<date>.json, drops duplicates, appends the rest to the day file.

import fs from "node:fs";
import path from "node:path";
import { getDb } from "../src/lib/db";
import { assess, commit } from "../src/lib/ingest";
import { paths, today } from "../src/lib/paths";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const dryRun = flag("dry-run");
const day = flag("baseline") ? "baseline" : (opt("date") ?? today());
const file = opt("file") ?? path.join(paths.inbox, `${day}.json`);

if (!fs.existsSync(file)) {
  console.error(`No inbox file at ${file}`);
  process.exit(1);
}

const input = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(input)) {
  console.error("Inbox file must be a JSON array of candidates.");
  process.exit(1);
}

const db = getDb();
const decisions = assess(db, input);

const icon = { new: "＋", accepted: "✓", review: "?", duplicate: "×" } as const;
decisions.forEach((x, i) => {
  console.log(`${icon[x.verdict]} [${String(i + 1).padStart(2)}] ${x.verdict.toUpperCase().padEnd(9)} ${x.candidate.text}`);
  if (x.verdict !== "new") {
    console.log(`        ${x.reason}`);
    for (const m of x.matches) {
      console.log(`        ${m.sim.score.toFixed(2)} (j ${m.sim.jaccard.toFixed(2)} c ${m.sim.containment.toFixed(2)} d ${m.sim.dice.toFixed(2)})  ${m.id} [${m.day}] ${m.text}`);
    }
  }
});

const count = (v: string) => decisions.filter((x) => x.verdict === v).length;
console.log(
  `\n${count("new")} new · ${count("accepted")} accepted after review · ${count("review")} need review · ${count("duplicate")} duplicates`,
);

if (dryRun) {
  console.log("Dry run — nothing written.");
  process.exit(0);
}
if (count("review") > 0) {
  console.error(
    `\n${count("review")} candidate(s) need a decision. Remove them from the inbox, or add "variantOf": "<id>" / "force": true, then rerun.`,
  );
  process.exit(2);
}

const { written, file: out, batch } = commit(db, day, decisions, { label: opt("label") });
console.log(`Wrote ${written} question(s) to ${path.relative(paths.root, out)}${batch ? ` as run ${batch}` : ""}`);
if (written > 0 && !opt("file")) {
  fs.mkdirSync(paths.processed, { recursive: true });
  const dest = path.join(paths.processed, `${day}-${Date.now()}.json`);
  fs.renameSync(file, dest);
  console.log(`Moved inbox to ${path.relative(paths.root, dest)}`);
}
