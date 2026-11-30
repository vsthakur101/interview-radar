---
name: todays-questions
description: Collect today's new senior frontend interview questions into Interview Radar. Use when the user says "today's questions", "get today's interview questions", "new questions", or invokes /todays-questions.
---

# Today's interview questions

Goal: add 20–30 **new** (never seen in the bank), **recent**, senior-level frontend interview
questions for a frontend engineer with 7 years of experience, each with hidden answer pointers,
into `content/daily/<today>.md`. Target India product companies (Flipkart, Swiggy, Zomato, Razorpay,
CRED, PhonePe, Meesho, Groww, Zepto, Atlassian, Microsoft, Uber, Walmart Global Tech, Adobe, Google,
Amazon…) plus global/remote companies.

## 1. See what the bank already has

```bash
pnpm stats
```

Note thin categories and what the last 7 days covered. Plan a mix:
- at least 3 Frontend System Design (HLD), 3 LLD / machine coding, 2 behavioral/leadership
- the rest spread over JS, TS, React/Next.js, browser/networking, performance, CSS, a11y,
  security, testing, tooling, architecture/design systems, AI-assisted dev — favour thin ones
- difficulty mostly medium/hard (this is a senior role)

## 2. Research (WebSearch, standard mode first; read promising pages)

Rotate sources so days differ. Prefer reports from the last ~6 months and record company + month.

- Interview experiences: LeetCode Discuss (interview-experience), GeeksforGeeks interview
  experiences, AmbitionBox and Glassdoor public interview pages, Medium, dev.to, Peerlist, Reddit
  (r/Frontend, r/reactjs, r/developersIndia, r/cscareerquestions), public LinkedIn posts, Blind
  public threads.
- Question banks (for gap filling only): yangshun/front-end-interview-handbook,
  greatfrontend/awesome-front-end-system-design, GreatFrontEnd public question lists, sudheerj repos.
- Useful queries: `"<company> frontend interview experience" 2026`, `SDE 2 / SDE 3 frontend interview
  experience <month> 2026`, `senior frontend machine coding round asked`, `frontend system design
  round asked 2026`.

Rules:
- Never log in, bypass paywalls or bot checks. Only use what a normal public page shows.
- Rewrite every question in your own words. Never copy someone's answer; pointers are your own.
- Every question needs at least one real source URL you actually saw (the page it was reported on).
- Skip junior trivia ("What is HTML?"). Reframe classics into the senior form actually being asked.

## 3. Write the inbox file

Write `content/inbox/<today>.json` — a JSON array. Schema (validated by `src/lib/schema.ts`):

```json
{
  "text": "Design a real-time collaborative spreadsheet like Google Sheets",
  "context": "Optional extra constraints the interviewer gave (multi-line ok).",
  "category": "hld",
  "type": "hld",
  "difficulty": "hard",
  "tags": ["system-design-hld", "real-time", "virtualization", "state-management"],
  "companies": ["Atlassian"],
  "reportedAt": "2026-11",
  "sources": [{ "url": "https://…", "title": "Atlassian P40 frontend interview experience" }],
  "pointers": "markdown — see below"
}
```

- `category`: hld | lld | javascript | typescript | react | css | browser | performance | a11y |
  security | testing | tooling | architecture | ai | behavioral | dsa
- `type`: conceptual | coding | hld | lld | debugging | scenario | behavioral
- `tags`: only from `TAGS` in `src/lib/taxonomy.ts` (add a tag there first if truly needed)

Answer pointers (markdown, ~6–12 bullets, collapsed in the app):
- what to clarify first, the core idea, the senior-level trade-offs, a short code sketch when it's
  a coding question, common pitfalls, and 2–3 likely follow-ups.
- HLD: use RADIO (Requirements, Architecture, Data model, Interface/API, Optimizations).
  A small ```mermaid diagram is welcome.
- Behavioral: STAR shape + what a senior answer must show (ownership, influence, trade-offs).

## 4. Dedupe and write

```bash
pnpm ingest --dry-run
```

For each `REVIEW` line, compare with the listed matches:
- same question → delete it from the inbox file
- genuinely different twist → add `"variantOf": "<id>"` (or `"force": true`)
`DUPLICATE` lines are skipped automatically; replace them with fresh questions if the count
falls under 20. Then:

```bash
pnpm ingest --label "<3-6 word theme of this run, e.g. DSA + tooling>"
```

Running again the same day appends to that day's file as the next **run** (Run 1, Run 2, …),
still de-duplicated. The label shows on the Timeline and in the day's run switcher.

## 5. Report

Tell the user: which run this was (Run N of today), how many new questions, how many were skipped as duplicates, the category mix,
companies seen, and point them at http://localhost:3130 (start it with the "interview-radar"
preview entry or `pnpm dev`).
