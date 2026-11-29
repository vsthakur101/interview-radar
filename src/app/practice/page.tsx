import Link from "next/link";
import { Markdown } from "@/components/Markdown";
import { PracticeCard } from "@/components/PracticeCard";
import { getFacets, getStats, nextPractice } from "@/lib/queries";
import { CATEGORIES } from "@/lib/taxonomy";

export const metadata = { title: "Practice" };

export default async function PracticePage({ searchParams }: PageProps<"/practice">) {
  const sp = await searchParams;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const skip = typeof sp.skip === "string" ? sp.skip.split(",").filter(Boolean).slice(-25) : [];
  const q = nextPractice({ category, skip }) ?? (skip.length ? nextPractice({ category }) : null);
  const stats = getStats();
  const cats = getFacets().categories;

  return (
    <main className="mx-auto max-w-[780px] px-5 pt-10 pb-24 sm:px-8 lg:pt-14">
      <div className="mb-2 text-xs font-medium tracking-[0.14em] text-accent uppercase">Practice</div>
      <h1 className="font-serif text-4xl font-[560] tracking-[-0.02em] text-ink sm:text-5xl">Answer out loud, then check</h1>
      <p className="mt-3 text-ink-2">
        Revisit items and low-confidence answers come back first, then questions you haven&apos;t seen.{" "}
        <span className="tabular-nums">
          {stats.confident} confident · {stats.revisit} to revisit · {stats.total - stats.done} unpracticed
        </span>
      </p>

      <div className="no-print mt-6 flex flex-wrap gap-1.5">
        <Link href="/practice" className={`rounded-full px-3 py-1 text-xs font-medium transition ${!category ? "bg-ink text-bg" : "border border-line text-ink-2 hover:border-line-2"}`}>
          Everything
        </Link>
        {CATEGORIES.filter((c) => cats.some((x) => x.name === c.id)).map((c) => (
          <Link
            key={c.id}
            href={`/practice?category=${c.id}`}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${category === c.id ? "bg-ink text-bg" : "border border-line text-ink-2 hover:border-line-2"}`}
          >
            {c.short}
          </Link>
        ))}
      </div>

      <div className="mt-8">
        {q ? (
          <PracticeCard key={q.id} q={q} skip={skip} category={category}>
            <Markdown className="prose prose-sm">{q.pointers}</Markdown>
          </PracticeCard>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-2 p-10 text-center text-ink-2">No questions yet — collect today&apos;s set first.</div>
        )}
      </div>
    </main>
  );
}
