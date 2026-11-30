import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fingerprint, similarity, verdict } from "./similarity";
import { parseDay, renderDay } from "./daymd";
import type { Question } from "./schema";
import { dayKey } from "./paths";

describe("day cutoff", () => {
  it("counts work before 4 AM as the previous day", () => {
    expect(dayKey(new Date(2026, 10, 30, 0, 52), 4)).toBe("2026-11-29");
    expect(dayKey(new Date(2026, 10, 30, 3, 59), 4)).toBe("2026-11-29");
    expect(dayKey(new Date(2026, 10, 30, 4, 0), 4)).toBe("2026-11-30");
    expect(dayKey(new Date(2026, 10, 30, 10, 32), 4)).toBe("2026-11-30");
  });
});

const v = (a: string, b: string) => verdict(similarity(a, b));

describe("similarity", () => {
  it("treats rewordings of the same prompt as duplicates", () => {
    expect(v("Explain the event loop in JavaScript", "How does the JavaScript event loop work?")).toBe("duplicate");
    expect(v("Implement a debounce function", "Write debounce in JS")).not.toBe("new");
    expect(fingerprint("What is a closure?")).toBe(fingerprint("Explain closures"));
  });

  it("flags extended versions of a prompt for review", () => {
    expect(v("Design a news feed", "Design a news feed with infinite scroll and offline support")).toBe("review");
  });

  it("keeps unrelated questions apart", () => {
    expect(v("Explain the event loop in JavaScript", "Design an autocomplete search box")).toBe("new");
    expect(v("Design a Google Sheets-like spreadsheet", "Design a video streaming player")).toBe("new");
    expect(v("useMemo vs useCallback", "How does React reconcile lists with keys?")).toBe("new");
  });
});

const sample: Question = {
  id: "q_deadbeef",
  fingerprint: "deadbeef00",
  day: "2026-11-30",
  position: 0,
  batch: 1,
  addedAt: "2026-11-30T05:00:00.000Z",
  text: "Design a real-time collaborative spreadsheet",
  context: "Assume 50 concurrent editors.\nOffline edits must merge.",
  category: "hld",
  type: "hld",
  difficulty: "hard",
  tags: ["system-design-hld", "real-time"],
  companies: ["Atlassian"],
  reportedAt: "2026-11",
  sources: [{ url: "https://example.com/a", title: "A" }],
  pointers: "- CRDT vs OT\n- Virtualized grid\n\n```ts\nconst a = 1\n```",
};

describe("day markdown", () => {
  it("round-trips questions losslessly", () => {
    const md = renderDay("2026-11-30", [sample, { ...sample, id: "q_2", fingerprint: "f2", position: 1, category: "javascript", text: "Explain closures", context: undefined }]);
    const back = parseDay("2026-11-30", md);
    expect(back).toHaveLength(2);
    const hld = back.find((q) => q.id === "q_deadbeef")!;
    expect(hld).toMatchObject({ ...sample, variantOf: undefined });
    expect(md).toContain("## Frontend System Design (HLD)");
    expect(md).toContain("<summary>Answer pointers</summary>");
  });
});

describe("ingest", () => {
  let mod: typeof import("./ingest");
  let db: import("better-sqlite3").Database;
  let root: string;

  beforeAll(async () => {
    const { paths } = await import("./paths");
    root = paths.root;
    // test-setup.ts points RADAR_ROOT at a temp dir; refuse to run against real data.
    if (!root.startsWith(fs.realpathSync(os.tmpdir())) && !root.startsWith(os.tmpdir())) {
      throw new Error(`Refusing to run ingest tests outside a temp dir: ${root}`);
    }
    mod = await import("./ingest");
    db = (await import("./db")).getDb();
  });

  const cand = (text: string, extra: object = {}) => ({
    text,
    category: "javascript",
    type: "conceptual",
    difficulty: "medium",
    tags: ["javascript"],
    sources: [{ url: "https://example.com", title: "x" }],
    pointers: "Some pointers for the answer here.",
    ...extra,
  });

  it("writes new questions, skips duplicates across runs and within a batch", () => {
    const first = mod.assess(db, [cand("Explain the event loop in JavaScript"), cand("How does the JS event loop work?")]);
    expect(first.map((x) => x.verdict)).toEqual(["new", "duplicate"]);
    mod.commit(db, "2026-11-29", first);

    const second = mod.assess(db, [cand("What is the event loop?"), cand("Implement Promise.all polyfill", { type: "coding" })]);
    expect(second.map((x) => x.verdict)).toEqual(["duplicate", "new"]);
    mod.commit(db, "2026-11-30", second);

    expect(fs.readFileSync(path.join(root, "content/daily/2026-11-30.md"), "utf8")).toContain("Promise.all");
    const r = mod.reindex(db);
    expect(r).toEqual({ days: 2, questions: 2 });
    expect(mod.readDayFile("2026-11-30").every((q) => q.batch === 1 && q.addedAt)).toBe(true);
  });

  it("numbers each run within a day and keeps run labels in the file", () => {
    const day = "2026-12-01";
    mod.commit(db, day, mod.assess(db, [cand("Explain CSS container queries", { category: "css" })]), { label: "first" });
    const r2 = mod.commit(db, day, mod.assess(db, [cand("Implement an LRU cache with O(1) operations", { category: "dsa" })]), { label: "DSA" });
    expect(r2.batch).toBe(2);
    const { questions, labels } = mod.readDay(day);
    expect(questions.map((q) => q.batch).sort()).toEqual([1, 2]);
    expect(labels).toEqual({ 1: "first", 2: "DSA" });
    expect(db.prepare(`SELECT n, label, count FROM batches WHERE day = ? ORDER BY n`).all(day)).toEqual([
      { n: 1, label: "first", count: 1 },
      { n: 2, label: "DSA", count: 1 },
    ]);
  });

  it("accepts review-band items only when marked", () => {
    mod.commit(db, "2026-11-30", mod.assess(db, [cand("Design a news feed", { category: "hld", type: "hld" })]));
    const longer = "Design a news feed with infinite scroll and offline support";
    expect(mod.assess(db, [cand(longer)])[0].verdict).toBe("review");
    expect(mod.assess(db, [cand(longer, { force: true })])[0].verdict).toBe("accepted");
  });
});
