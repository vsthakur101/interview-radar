import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { QuestionCard } from "@/components/QuestionCard";
import { getQuestion, getSimilar } from "@/lib/queries";
import { prettyDate } from "@/lib/daymd";

export async function generateMetadata({ params }: PageProps<"/q/[id]">) {
  const { id } = await params;
  return { title: getQuestion(id)?.text.slice(0, 60) ?? "Question" };
}

export default async function QuestionPage({ params }: PageProps<"/q/[id]">) {
  const { id } = await params;
  const q = getQuestion(id);
  if (!q) notFound();
  const similar = getSimilar(q, 6);
  const variantOf = q.variantOf ? getQuestion(q.variantOf) : null;

  return (
    <main className="mx-auto max-w-[800px] px-5 pt-10 pb-24 sm:px-8 lg:pt-14">
      <Link href={`/day/${q.day}`} className="no-print mb-6 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> {prettyDate(q.day)}
      </Link>
      <QuestionCard q={q} defaultOpen>
        <Markdown className="prose prose-sm">{q.pointers}</Markdown>
      </QuestionCard>

      {variantOf && (
        <p className="mt-4 text-sm text-ink-2">
          Variant of{" "}
          <Link href={`/q/${variantOf.id}`} className="text-ink underline underline-offset-4">
            {variantOf.text}
          </Link>
        </p>
      )}

      {similar.length > 0 && (
        <section className="no-print mt-12">
          <h2 className="mb-3 font-serif text-xl text-ink">Related questions</h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {similar.map((s) => (
              <li key={s.id}>
                <Link href={`/q/${s.id}`} className="flex items-baseline gap-3 px-4 py-3 text-[15px] text-ink-2 transition hover:text-ink">
                  <span className="min-w-0 flex-1">{s.text}</span>
                  <span className="shrink-0 font-mono text-[11px] text-ink-3">{s.day}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
