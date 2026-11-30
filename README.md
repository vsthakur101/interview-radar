# Interview Radar

Local-only app for **daily, de-duplicated senior frontend interview questions** (7 yrs, India product
companies + global). Each day's set lives in `content/daily/YYYY-MM-DD.md`; SQLite indexes it and
keeps your progress, notes and bookmarks.

> Personal use only. Questions are rewritten in our own words with source links. Don't publish or
> deploy `content/` or `data/`.

## Daily workflow

In Claude Code, inside this folder, say **"today's questions"** (or `/todays-questions`).
Claude follows `.claude/skills/todays-questions/SKILL.md`:

1. `pnpm stats` — see which categories are thin
2. researches recent interview reports, writes `content/inbox/<date>.json`
3. `pnpm ingest --dry-run` — exact + near-duplicate check against everything collected so far
4. `pnpm ingest` — appends only new questions to today's markdown file

## Run

```bash
pnpm dev          # http://localhost:3130
pnpm build && pnpm start
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm ingest [--dry-run] [--date YYYY-MM-DD] [--baseline]` | Dedupe the inbox file and write the day file |
| `pnpm reindex` | Rebuild the search index from all markdown (keeps your progress) |
| `pnpm stats` | Coverage by category, tags, companies, sources |
| `pnpm test` | Similarity, markdown round-trip and ingest tests |

## Pages

- **Today / Day** — cards grouped by category, hidden answer pointers, practiced/confident/revisit,
  notes, bookmarks, keyboard (`j/k`, `space`, `p`, `c`, `r`, `s`, `n`), Export PDF (print),
  Markdown view of the raw file
- **Timeline** — heatmap + per-day category mix
- **All questions** — full-text search (SQLite FTS5) + filters by category, type, difficulty,
  status, company, tag
- **Practice** — one at a time, self-rate 1–5; revisit/low-confidence come back first
- **Library** — drop PDFs or `.md` files into `library/`; PDF reader with thumbnails, zoom,
  find-in-PDF, night mode, remembers your page
- **⌘K / `/`** — jump to any question, tag or day

## Dedupe

`src/lib/similarity.ts`: stop-word-stripped token sets → fingerprint (exact match), plus Jaccard,
containment and trigram similarity on FTS5 candidates. ≥ 0.8 Jaccard is auto-skipped; 0.55–0.8 must be
resolved by marking `"variantOf": "<id>"` or `"force": true`, or by deleting the candidate.
