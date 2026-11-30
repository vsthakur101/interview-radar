import Link from "next/link";
import { getDays } from "@/lib/queries";
import { prettyDate } from "@/lib/daymd";
import { CATEGORIES, categoryOf } from "@/lib/taxonomy";
import { today } from "@/lib/paths";
import { runTime } from "@/components/RunTabs";

export const metadata = { title: "Timeline" };

const WEEKS = 26;

export default function TimelinePage() {
  const days = getDays();
  const dated = days.filter((d) => d.day !== "baseline");
  const baseline = days.find((d) => d.day === "baseline");
  const byDay = new Map(dated.map((d) => [d.day, d]));
  const max = Math.max(1, ...dated.map((d) => d.count));
  const total = dated.reduce((s, d) => s + d.count, 0);

  // calendar grid: columns = weeks (Mon-first), rows = weekdays
  const end = new Date(today() + "T00:00:00");
  const start = new Date(end);
  start.setDate(start.getDate() - (WEEKS * 7 - 1));
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const cells: { key: string; date: Date }[] = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) cells.push({ key: d.toLocaleDateString("en-CA"), date: new Date(d) });
  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <main className="mx-auto max-w-[980px] px-5 pt-10 pb-24 sm:px-8 lg:pt-14">
      <div className="mb-2 text-xs font-medium tracking-[0.14em] text-accent uppercase">Timeline</div>
      <h1 className="font-serif text-4xl font-[560] tracking-[-0.02em] text-ink sm:text-5xl">Every day, only what&apos;s new</h1>
      <p className="mt-3 text-ink-2">
        <span className="font-medium text-ink tabular-nums">{total}</span> questions across <span className="tabular-nums">{dated.length}</span> days
        {baseline && (
          <>
            {" "}· plus <Link href="/day/baseline" className="text-ink underline underline-offset-4">{baseline.count} evergreen</Link>
          </>
        )}
      </p>

      <section className="mt-8 overflow-x-auto rounded-2xl border border-line bg-panel p-5 shadow-[var(--shadow)]">
        <div className="flex gap-[3px]">
          {weeks.map((w, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {w.map((c) => {
                const d = byDay.get(c.key);
                const level = d ? Math.ceil((d.count / max) * 4) : 0;
                const cls = ["bg-sunken", "bg-accent/25", "bg-accent/45", "bg-accent/70", "bg-accent"][level];
                const cell = <span className={`block size-3.5 rounded-[4px] ${cls} ${c.key === today() ? "ring-1 ring-ink/40" : ""}`} />;
                return d ? (
                  <Link key={c.key} href={`/day/${c.key}`} title={`${c.key}: ${d.count} questions`}>
                    {cell}
                  </Link>
                ) : (
                  <span key={c.key} title={c.key}>{cell}</span>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-[11px] text-ink-3">
          <span>Last {WEEKS} weeks</span>
          <span className="flex items-center gap-1">
            Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`size-2.5 rounded-[3px] ${["bg-sunken", "bg-accent/25", "bg-accent/45", "bg-accent/70", "bg-accent"][l]}`} />)} More
          </span>
        </div>
      </section>

      <section className="mt-10 space-y-2">
        {dated.length === 0 && <p className="text-ink-2">No days yet. Ask Claude for today&apos;s questions to start.</p>}
        {dated.map((d) => (
          <div key={d.day} className="rounded-xl border border-transparent transition hover:border-line hover:bg-panel">
          <Link href={`/day/${d.day}`} className="group flex items-center gap-5 px-4 py-3.5">
            <div className="w-40 shrink-0">
              <div className="font-serif text-lg text-ink">{prettyDate(d.day)}</div>
              <div className="text-xs text-ink-3 tabular-nums">
                {d.count} questions · {d.done} practiced
              </div>
            </div>
            <div className="flex h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sunken">
              {CATEGORIES.filter((c) => d.categories[c.id]).map((c) => (
                <span key={c.id} title={`${c.label}: ${d.categories[c.id]}`} className="cat-bar h-full" style={{ "--h": c.hue, width: `${(d.categories[c.id] / d.count) * 100}%` } as React.CSSProperties} />
              ))}
            </div>
            <div className="hidden w-56 shrink-0 flex-wrap gap-1 sm:flex">
              {Object.entries(d.categories)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([id, n]) => (
                  <span key={id} className="cat rounded-full px-1.5 py-0.5 text-[10px]" style={{ "--h": categoryOf(id).hue } as React.CSSProperties}>
                    {categoryOf(id).short} {n}
                  </span>
                ))}
            </div>
          </Link>
          {d.batches.length > 1 && (
            <ol className="ml-4 border-l border-line pb-3 pl-4 sm:ml-[11.25rem]">
              {d.batches.map((b, i) => (
                <li key={b.n}>
                  <Link href={`/day/${d.day}?run=${b.n}`} className="flex items-center gap-3 rounded-lg py-1.5 pr-3 text-sm text-ink-2 transition hover:text-ink">
                    <span className={`size-2 shrink-0 rounded-full ${i === d.batches.length - 1 ? "bg-accent" : "bg-line-2"}`} />
                    <span className="w-14 shrink-0 font-medium text-ink">Run {b.n}</span>
                    <span className="w-16 shrink-0 text-xs text-ink-3 tabular-nums">{runTime(b.at)}</span>
                    <span className="min-w-0 flex-1 truncate">{b.label ?? Object.keys(b.categories).map((c) => categoryOf(c).short).join(", ")}</span>
                    <span className="shrink-0 text-xs text-ink-3 tabular-nums">
                      {b.count} q · {b.done} done
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          </div>
        ))}
      </section>
    </main>
  );
}
