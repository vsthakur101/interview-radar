"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Eye, Timer } from "lucide-react";
import { rate } from "@/app/actions";
import type { QuestionView } from "@/lib/queries";
import { QuestionCard } from "./QuestionCard";

const RATINGS = [
  { n: 1, label: "Blanked", hint: "revisit" },
  { n: 2, label: "Shaky", hint: "revisit" },
  { n: 3, label: "Okay", hint: "practiced" },
  { n: 4, label: "Good", hint: "confident" },
  { n: 5, label: "Nailed it", hint: "confident" },
];

export function PracticeCard({ q, skip, category, children }: { q: QuestionView; skip: string[]; category?: string; children: React.ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  const [secs, setSecs] = useState(0);
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (revealed) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [revealed]);

  const submit = (n: number) =>
    start(async () => {
      await rate(q.id, n);
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      params.set("skip", [...skip, q.id].slice(-25).join(","));
      router.push(`/practice?${params}`, { scroll: false });
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === " " && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && /^[1-5]$/.test(e.key)) submit(Number(e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <div className={clsx("space-y-4 transition", pending && "pointer-events-none opacity-60")}>
      <QuestionCard q={q} hideReveal>
        {null}
      </QuestionCard>

      {!revealed ? (
        <button
          onClick={() => setRevealed(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink py-4 text-sm font-medium text-bg transition hover:opacity-90"
        >
          <Eye className="size-4" /> Reveal answer pointers <kbd className="ml-2 rounded border border-bg/30 px-1.5 font-mono text-[10px]">space</kbd>
          <span className="ml-4 flex items-center gap-1 font-mono text-xs opacity-70">
            <Timer className="size-3.5" /> {mm}
          </span>
        </button>
      ) : (
        <>
          <div className="rounded-2xl border border-line bg-panel px-5 py-4 shadow-[var(--shadow)]">{children}</div>
          <div className="rounded-2xl border border-line bg-panel p-4">
            <div className="mb-3 text-center text-sm text-ink-2">How did your answer compare?</div>
            <div className="grid grid-cols-5 gap-2">
              {RATINGS.map((r) => (
                <button
                  key={r.n}
                  onClick={() => submit(r.n)}
                  className="rounded-xl border border-line px-2 py-2.5 text-center transition hover:border-ink hover:bg-sunken"
                >
                  <div className="font-mono text-[11px] text-ink-3">{r.n}</div>
                  <div className="text-sm font-medium text-ink">{r.label}</div>
                  <div className="text-[10px] text-ink-3">{r.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
