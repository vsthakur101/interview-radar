import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText, LayoutList } from "lucide-react";
import { Markdown } from "./Markdown";
import { QuestionCard, CategoryChip } from "./QuestionCard";
import { DayToolbar, DayKeys, ReadingProgress } from "./DayClient";
import { RunTabs } from "./RunTabs";
import { prettyDate } from "@/lib/daymd";
import { getDays, type QuestionView } from "@/lib/queries";
import { CATEGORIES } from "@/lib/taxonomy";

export async function DayView({
  day,
  questions: allQuestions,
  isToday = false,
  run,
}: {
  day: string;
  questions: QuestionView[];
  isToday?: boolean;
  /** show only this collection run */
  run?: number;
}) {
  const summaries = getDays();
  const summary = summaries.find((d) => d.day === day);
  const batches = summary?.batches ?? [];
  const latestRun = batches.length ? batches[batches.length - 1].n : 1;
  const activeRun = run && batches.some((b) => b.n === run) ? run : undefined;
  const questions = activeRun ? allQuestions.filter((q) => q.batch === activeRun) : allQuestions;
  const base = isToday ? "/" : `/day/${day}`;
  const days = summaries.map((d) => d.day).filter((d) => d !== "baseline");
  const i = days.indexOf(day);
  const newer = i > 0 ? days[i - 1] : null;
  const older = i >= 0 && i < days.length - 1 ? days[i + 1] : null;
  const done = questions.filter((q) => q.status === "practiced" || q.status === "confident").length;
  const companies = [...new Set(questions.flatMap((q) => q.companies))];
  const sections = CATEGORIES.map((c) => ({ ...c, items: questions.filter((q) => q.category === c.id) })).filter((s) => s.items.length);
  let n = 0;

  return (
    <div className="mx-auto flex max-w-[1180px] gap-10 px-5 pt-8 pb-24 sm:px-8 lg:pt-12">
      <ReadingProgress />
      <DayKeys />
      <main className="min-w-0 flex-1 lg:max-w-[760px]">
        <header className="mb-8">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium tracking-[0.14em] text-accent uppercase">
            {isToday ? "Today's set" : day === "baseline" ? "Evergreen" : "Daily set"}
          </div>
          <h1 className="font-serif text-[2.4rem] leading-[1.1] font-[560] tracking-[-0.02em] text-ink sm:text-5xl">{prettyDate(day)}</h1>
          <p className="mt-3 text-ink-2">
            <span className="font-medium text-ink tabular-nums">{questions.length}</span> {activeRun ? `questions in run ${activeRun}` : "new questions"} ·{" "}
            <span className="tabular-nums">{done}</span> practiced
            {companies.length > 0 && (
              <>
                {" "}
                · reported at <span className="text-ink">{companies.slice(0, 6).join(", ")}</span>
                {companies.length > 6 && ` +${companies.length - 6}`}
              </>
            )}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <DayToolbar />
            <Link href={`/day/${day}/doc`} className="no-print flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-2 transition hover:border-line-2 hover:text-ink">
              <FileText className="size-3.5" /> Markdown view
            </Link>
          </div>
          <RunTabs base={base} batches={batches} active={activeRun} total={allQuestions.length} />
        </header>

        {questions.length === 0 ? (
          <EmptyDay isToday={isToday} />
        ) : (
          <div className="space-y-12">
            {sections.map((s) => (
              <section key={s.id} id={`sec-${s.id}`} className="scroll-mt-16">
                <h2 className="mb-4 flex items-center gap-3 font-serif text-2xl font-[560] tracking-[-0.01em] text-ink">
                  <span className="cat-dot size-2.5 rounded-full" style={{ "--h": s.hue } as React.CSSProperties} />
                  {s.label}
                  <span className="font-sans text-sm font-normal text-ink-3">{s.items.length}</span>
                </h2>
                <div className="space-y-4">
                  {s.items.map((q) => (
                    <QuestionCard
                      key={q.id}
                      q={q}
                      n={++n}
                      runBadge={batches.length > 1 && !activeRun ? { label: q.batch === latestRun ? `Run ${q.batch} · new` : `Run ${q.batch}`, latest: q.batch === latestRun } : undefined}
                    >
                      <Markdown className="prose prose-sm">{q.pointers}</Markdown>
                    </QuestionCard>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <nav className="no-print mt-16 flex justify-between border-t border-line pt-6 text-sm">
          {older ? (
            <Link href={`/day/${older}`} className="flex items-center gap-2 text-ink-2 hover:text-ink">
              <ArrowLeft className="size-4" /> {prettyDate(older)}
            </Link>
          ) : (
            <span />
          )}
          {newer ? (
            <Link href={`/day/${newer}`} className="flex items-center gap-2 text-ink-2 hover:text-ink">
              {prettyDate(newer)} <ArrowRight className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </main>

      {questions.length > 0 && (
        <aside className="no-print sticky top-10 hidden h-[calc(100dvh-5rem)] w-64 shrink-0 overflow-y-auto pb-10 lg:block">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium tracking-[0.12em] text-ink-3 uppercase">
            <LayoutList className="size-3.5" /> On this day
          </div>
          <TocList sections={sections} />
          <div className="mt-6 rounded-xl border border-line p-3 text-[11px] leading-relaxed text-ink-3">
            <div className="mb-1 font-medium text-ink-2">Keys</div>
            <kbd className="font-mono">j/k</kbd> next/prev · <kbd className="font-mono">space</kbd> reveal ·{" "}
            <kbd className="font-mono">p</kbd> practiced · <kbd className="font-mono">c</kbd> confident ·{" "}
            <kbd className="font-mono">r</kbd> revisit · <kbd className="font-mono">s</kbd> save · <kbd className="font-mono">n</kbd> note
          </div>
        </aside>
      )}
    </div>
  );
}

function TocList({ sections }: { sections: { id: string; label: string; hue: number; items: QuestionView[] }[] }) {
  let n = 0;
  return (
    <ol className="space-y-4 text-[13px]">
      {sections.map((s) => (
        <li key={s.id}>
          <a href={`#sec-${s.id}`} className="mb-1.5 flex items-center gap-2 font-medium text-ink hover:text-accent">
            <CategoryChip id={s.id} short />
          </a>
          <ol className="space-y-1 border-l border-line pl-3">
            {s.items.map((q) => {
              n++;
              const done = q.status === "practiced" || q.status === "confident";
              return (
                <li key={q.id}>
                  <a href={`#${q.id}`} data-toc={q.id} className={`line-clamp-2 leading-snug transition hover:text-ink ${done ? "text-ink-3 line-through decoration-line-2" : "text-ink-2"}`}>
                    <span className="mr-1 font-mono text-[11px] text-ink-3">{n}.</span>
                    {q.text}
                  </a>
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}

function EmptyDay({ isToday }: { isToday: boolean }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-2 bg-panel/50 p-10 text-center">
      <div className="font-serif text-2xl text-ink">{isToday ? "No questions collected yet today" : "Nothing here"}</div>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-2">
        Ask Claude <span className="font-medium text-ink">“today&apos;s questions”</span> in this project. It researches fresh interview reports, removes anything
        you&apos;ve already seen, and writes <code className="font-mono text-xs">content/daily/&lt;date&gt;.md</code>.
      </p>
      <Link href="/timeline" className="mt-5 inline-block text-sm text-accent underline underline-offset-4">
        Browse earlier days
      </Link>
    </div>
  );
}
