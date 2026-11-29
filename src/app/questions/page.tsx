import Link from "next/link";
import { Suspense } from "react";
import { FilterBar } from "@/components/FilterBar";
import { Markdown } from "@/components/Markdown";
import { QuestionCard } from "@/components/QuestionCard";
import { getFacets, searchQuestions } from "@/lib/queries";
import { CATEGORIES, QUESTION_TYPES } from "@/lib/taxonomy";

export const metadata = { title: "All questions" };

const PER_PAGE = 30;

export default async function QuestionsPage({ searchParams }: PageProps<"/questions">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const page = Math.max(1, Number(s("page") ?? 1) || 1);
  const { items, total } = searchQuestions({
    q: s("q"),
    category: s("category"),
    type: s("type"),
    difficulty: s("difficulty"),
    tag: s("tag"),
    company: s("company"),
    status: s("status"),
    bookmarked: !!s("saved"),
    sort: s("sort") as "newest" | "oldest" | undefined,
    limit: PER_PAGE,
    offset: (page - 1) * PER_PAGE,
  });
  const facets = getFacets();
  const pages = Math.ceil(total / PER_PAGE);
  const href = (p: number) => {
    const next = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]);
    next.set("page", String(p));
    return `/questions?${next}`;
  };

  return (
    <main className="mx-auto max-w-[860px] px-5 pt-10 pb-24 sm:px-8 lg:pt-14">
      <div className="mb-2 text-xs font-medium tracking-[0.14em] text-accent uppercase">Question bank</div>
      <h1 className="mb-6 font-serif text-4xl font-[560] tracking-[-0.02em] text-ink sm:text-5xl">All questions</h1>

      <Suspense>
        <FilterBar
          categories={CATEGORIES.filter((c) => facets.categories.some((f) => f.name === c.id)).map((c) => ({
            value: c.id,
            label: `${c.label} (${facets.categories.find((f) => f.name === c.id)?.n})`,
          }))}
          types={QUESTION_TYPES.map((t) => ({ value: t, label: t }))}
          companies={facets.companies.map((c) => ({ value: c.name, label: `${c.name} (${c.n})` }))}
          tags={facets.tags}
        />
      </Suspense>

      <div className="mt-6 mb-3 text-sm text-ink-3 tabular-nums">
        {total} {total === 1 ? "question" : "questions"}
        {pages > 1 && ` · page ${page} of ${pages}`}
      </div>

      <div className="space-y-4">
        {items.map((q) => (
          <QuestionCard key={q.id} q={q} showDay>
            <Markdown className="prose prose-sm">{q.pointers}</Markdown>
          </QuestionCard>
        ))}
        {items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line-2 p-10 text-center text-ink-2">No questions match these filters.</div>
        )}
      </div>

      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-1.5 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={href(p)} className={`grid size-8 place-items-center rounded-lg tabular-nums ${p === page ? "bg-ink text-bg" : "text-ink-2 hover:bg-sunken"}`}>
              {p}
            </Link>
          ))}
        </nav>
      )}
    </main>
  );
}
