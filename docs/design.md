# Interview Radar — Design

_2026-11-30 · status: draft, awaiting approval_

## Intent

A personal, local-only web app that builds a growing, de-duplicated bank of **current** interview questions for a **senior frontend engineer (7 yrs)**. Each day, when asked "today's questions", Claude researches the web, writes up only new questions, and saves them as one dated markdown file. The app is the place to read, search, tag-filter and practice them.

**Success:** opening the app each morning shows a fresh, non-repeating set of questions that are actually being asked now at India product companies and global companies, with enough guidance to self-check an answer.

## Goals

- One markdown file per day: `content/daily/YYYY-MM-DD.md`, never containing a question already in the bank.
- Coverage: JavaScript, TypeScript, React (+Next.js), CSS/layout, browser & networking, performance & Web Vitals, accessibility, security, testing, tooling/build, **frontend system design (HLD)**, **LLD / machine coding**, backend/system design basics a senior FE is asked, **behavioral/leadership**, AI-assisted development.
- Every question tagged and carrying hidden **answer pointers** (key points, pitfalls, follow-ups a senior answer should hit).
- Best-in-class markdown reader; a solid PDF reader/export as secondary.
- Target: India product companies (Flipkart, Swiggy, Zomato, Razorpay, CRED, PhonePe, Meesho, Atlassian IN, Microsoft IN, Uber IN, Walmart GL…) + global/remote.

## Non-goals

- No unattended scraper, no cron, no Anthropic API key (approach A chosen).
- No deployment, no multi-user, no auth. Runs on localhost only.
- Not a DSA/LeetCode tracker (DSA rounds get a light tag only).

## Anti-goals (failure even if it "works")

- Repeating questions day to day under different wording.
- Generic listicle filler ("What is React?") instead of senior-level, recently reported questions.
- Copying paywalled or copyrighted answers verbatim. Questions are rewritten in our own words with a source link; answers are Claude's own.
- Logging into or bypassing protections on Glassdoor/LinkedIn/AmbitionBox/Blind.

## Constraints

- Stack matches gym-tracker: Next.js 16.4 (App Router), React 19.3, Tailwind 4, TypeScript, **pnpm**, Node 22.
- SQLite via `better-sqlite3` (FTS5 built in). Needs `pnpm approve-builds` for the native module.
- Content is **personal-use only**: never publish or deploy `content/` or the DB.
- Location: `~/Documents/interview-radar`; preview entry "interview-radar" in `~/Downloads/Study/.claude/launch.json`, port 3130.

## Approaches considered

| | Approach | Verdict |
|---|---|---|
| **A** | **Claude on request**: project skill `/todays-questions` → Claude searches + writes → `pnpm ingest` dedupes and writes the day file | **Chosen.** Best quality, zero upkeep, no API key, matches "whenever I ask you". |
| B | Unattended scraper (dev.to/Reddit/HN/GitHub APIs + Claude API extraction) | Rejected: needs API key, weaker sources (no Glassdoor/AmbitionBox), breaks when sites change. |
| C | A now, B later | Possible later; nothing in A blocks it (ingest script is the shared entry point). |

## How it works

### 1. Daily collection (the `/todays-questions` skill)

Lives in `.claude/skills/todays-questions/SKILL.md` inside the project so the workflow is repeatable in any session.

1. Read `pnpm stats` output: totals per tag, which tags are thin, last 7 days' topics → pick a balanced mix (target **20–30 questions/day**, at least 3 HLD, 3 LLD/machine-coding, 2 behavioral).
2. Research with WebSearch (+ page reads) across rotating sources:
   - Interview experiences: LeetCode Discuss, GeeksforGeeks, AmbitionBox, Glassdoor public pages, Medium, dev.to, Peerlist, Reddit (r/Frontend, r/developersIndia, r/cscareerquestions), LinkedIn public posts.
   - Question banks: yangshun/front-end-interview-handbook, greatfrontend/awesome-front-end-system-design, GreatFrontEnd public lists, sudheerj JS/React repos.
   - Prefer reports from the last ~6 months; record company + date when known.
3. Write candidates to `content/inbox/YYYY-MM-DD.json` (structured, see schema below).
4. `pnpm ingest --dry-run` → prints each candidate with its top-3 nearest existing questions and a similarity score.
5. Claude drops/merges near-dupes (or marks "variant of qXXXX" when the new phrasing adds a real twist), then `pnpm ingest` writes `content/daily/YYYY-MM-DD.md` and updates SQLite.
6. Report: N new, M skipped as duplicates, tag breakdown.

Running it twice on the same day appends to that day's file (still de-duplicated).

### 2. Dedupe

- **Exact:** normalized text (lowercase, strip punctuation/stopwords, collapse whitespace) → SHA-1 `fingerprint`, unique index.
- **Near:** FTS5 BM25 query for top-10 candidates, then token-set Jaccard + character-trigram similarity. ≥ 0.80 → auto-reject; 0.55–0.80 → shown to Claude to judge; < 0.55 → new.
- Claude's judgement is the final pass (catches semantic dupes that share few words).

### 3. Storage

**Markdown is the source of truth** for content (readable, diffable, survives a DB wipe). **SQLite** is the index plus your personal state. `pnpm reindex` rebuilds content tables from markdown; user-state tables are never touched by reindex.

Day file format:

```markdown
---
date: 2026-11-30
count: 24
tags: [react, performance, system-design-hld, ...]
sources: 11
---

# Interview Questions — 30 Nov 2026

## Frontend System Design (HLD)

### Design a real-time collaborative spreadsheet (Google Sheets–like)
<!-- qid: q_7f3a91 -->
`system-design-hld` `real-time` `state-management` · **Hard** · Seen at: Atlassian (Nov 2026) · [source](https://…)

<details>
<summary>Answer pointers</summary>

- Clarify: rows/cols scale, concurrent editors, offline?
- Rendering: virtualized grid (canvas vs DOM trade-off)…
- Sync: CRDT vs OT, cursor presence…
- Pitfalls: …
- Likely follow-ups: …
</details>
```

Inbox JSON schema (what Claude writes, what ingest reads):

```ts
{ text: string; category: Category; type: 'conceptual'|'coding'|'hld'|'lld'|'behavioral'|'debugging';
  difficulty: 'easy'|'medium'|'hard'; tags: string[]; companies?: string[]; reportedAt?: string;
  sources: { url: string; title: string }[]; pointers: string /* markdown */ }
```

SQLite tables:

- `questions` (id, fingerprint UNIQUE, text, category, type, difficulty, day, position, pointers_md, created_at)
- `questions_fts` (FTS5 over text + pointers)
- `tags`, `question_tags`, `companies`, `question_companies`, `sources`, `question_sources`
- `days` (date, count, file_path)
- **user state:** `progress` (question_id, status: new|practiced|confident|revisit, confidence 1–5, last_reviewed_at), `bookmarks`, `notes` (question_id, body_md, updated_at), `reading_state` (doc path, scroll/page)

Tag vocabulary is controlled (a `tags.ts` list) so they don't drift: e.g. `javascript`, `typescript`, `react`, `nextjs`, `css`, `browser`, `networking`, `performance`, `web-vitals`, `a11y`, `security`, `testing`, `build-tooling`, `state-management`, `system-design-hld`, `lld-machine-coding`, `design-system`, `micro-frontends`, `behavioral`, `leadership`, `ai-assisted-dev`, `dsa` + company tags.

### 4. UI (Next.js App Router, server components read SQLite directly; mutations via server actions)

- **`/` Today:** today's file in the reader, quick stats (new today, streak, practiced %), "practice mode" button.
- **`/day/[date]` Reader:** sticky TOC grouped by category, reading progress bar, per-question checkbox + confidence stars + note drawer, hidden pointers with "reveal all", focus mode, prev/next day, print stylesheet → **Export PDF**.
- **`/timeline`:** calendar heatmap of days (count per day) + list view.
- **`/questions`:** the whole bank — FTS search, facet filters (tag, type, difficulty, company, status, date range), sort, saved filters.
- **`/practice`:** one question at a time, reveal pointers, rate yourself → simple spaced repetition (revisit queue weighted by low confidence + age).
- **`/library`:** PDFs dropped into `library/` → react-pdf viewer (thumbnails, zoom, in-PDF search, remembers last page); also opens any `.md` in `library/` in the markdown reader.
- **Global:** ⌘K command palette (jump to question/day/tag), dark/light theme, keyboard shortcuts (j/k next question, space reveal, p practiced).

Markdown rendering: `react-markdown` + `remark-gfm` + `rehype-pretty-code` (Shiki, dual theme) + Mermaid for diagrams + GitHub-style callouts, `<details>` styled as reveal cards.

Visual direction: calm "reading app" feel — editorial serif headings, comfortable 68–72ch line length, generous spacing, subtle accents per category. Final look decided during build (frontend-design pass).

### 5. Scripts

`pnpm dev` · `pnpm ingest [--dry-run] [--date]` · `pnpm reindex` · `pnpm stats` · `pnpm export:pdf <date>` (optional, print-to-PDF via browser is the default).

## Build order (milestones)

1. Scaffold + DB schema + markdown parser/writer + `ingest`/`reindex`/`stats` with dedupe tests.
2. `/todays-questions` skill + **first real run for 2026-11-30** (also seeds a baseline bank from the evergreen repos so dedupe has something to compare against).
3. Reader page + Today + Timeline.
4. Question bank search/filters + progress/notes.
5. Practice mode, Library (PDF + md), ⌘K, export, polish.

## Decided by the user

- Approach A (Claude on request).
- Hidden answer pointers per question.
- Target India product companies + global.
- Markdown reading is the priority; PDF is secondary (_Claude's reading of the answer "Markdown" — confirm_).

## Claude's calls (correct any)

- Name `interview-radar`, location `~/Documents/interview-radar`, port 3130, local-only.
- 20–30 questions/day with a minimum HLD/LLD/behavioral mix.
- Similarity thresholds 0.80 / 0.55 (tunable).
- Seeding a one-time baseline from evergreen question banks on day 1, marked `baseline` and kept out of "today".
- Simple spaced-repetition practice mode added (not asked for, cheap and useful).

## Left to the builder

Component library details, exact colors/typography, Mermaid lazy-loading, test framework (Vitest).
