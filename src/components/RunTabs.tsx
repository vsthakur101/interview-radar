import Link from "next/link";
import clsx from "clsx";
import type { DaySummary } from "@/lib/queries";

export function runTime(at?: string) {
  if (!at) return "";
  return new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** "All runs · Run 1 · Run 2" switcher shown when a day was collected in several runs. */
export function RunTabs({
  base,
  batches,
  active,
  total,
}: {
  base: string;
  batches: DaySummary["batches"];
  active?: number;
  total: number;
}) {
  if (batches.length < 2) return null;
  const latest = batches[batches.length - 1].n;
  const pill = (on: boolean) =>
    clsx(
      "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition",
      on ? "border-ink bg-ink text-bg" : "border-line bg-panel text-ink-2 hover:border-line-2 hover:text-ink",
    );
  return (
    <nav className="no-print mt-5 flex flex-wrap gap-2" aria-label="Collection runs">
      <Link href={base} className={pill(!active)} scroll={false}>
        <span className="font-medium">All runs</span>
        <span className="tabular-nums opacity-70">{total}</span>
      </Link>
      {batches.map((b) => (
        <Link key={b.n} href={`${base}?run=${b.n}`} className={pill(active === b.n)} scroll={false}>
          <span className="flex flex-col leading-tight">
            <span className="font-medium">
              Run {b.n}
              {b.n === latest && <span className={clsx("ml-1.5", active === b.n ? "opacity-80" : "text-accent")}>· latest</span>}
            </span>
            <span className="opacity-70">
              {runTime(b.at)}
              {b.label ? ` · ${b.label}` : ""}
            </span>
          </span>
          <span className="tabular-nums opacity-70">{b.count}</span>
        </Link>
      ))}
    </nav>
  );
}
