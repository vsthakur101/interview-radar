"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Bookmark, Check, ChevronDown, ExternalLink, NotebookPen, RotateCcw, Sparkles } from "lucide-react";
import { saveNote, setStatus, toggleBookmark } from "@/app/actions";
import type { QuestionView, Status } from "@/lib/queries";
import { categoryOf } from "@/lib/taxonomy";

const DIFF = {
  easy: { label: "Easy", cls: "text-ok" },
  medium: { label: "Medium", cls: "text-warn" },
  hard: { label: "Hard", cls: "text-accent" },
} as const;

export function CategoryChip({ id, short = false }: { id: string; short?: boolean }) {
  const c = categoryOf(id);
  return (
    <span className="cat inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ "--h": c.hue } as React.CSSProperties}>
      {short ? c.short : c.label}
    </span>
  );
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function QuestionCard({
  q,
  n,
  children,
  defaultOpen = false,
  showDay = false,
  hideReveal = false,
  runBadge,
}: {
  q: QuestionView;
  n?: number;
  /** e.g. "Run 2 · new" when a day has several collection runs */
  runBadge?: { label: string; latest: boolean };
  /** server-rendered answer pointers */
  children: React.ReactNode;
  defaultOpen?: boolean;
  showDay?: boolean;
  hideReveal?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [noteOpen, setNoteOpen] = useState(!!q.note);
  const [note, setNote] = useState(q.note ?? "");
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [, start] = useTransition();
  const [state, apply] = useOptimistic(
    { status: q.status, bookmarked: q.bookmarked },
    (s, patch: Partial<{ status: Status; bookmarked: boolean }>) => ({ ...s, ...patch }),
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onReveal = (e: Event) => setOpen((e as CustomEvent<boolean>).detail);
    window.addEventListener("reveal-all", onReveal);
    return () => window.removeEventListener("reveal-all", onReveal);
  }, []);

  const mark = (status: Status) =>
    start(async () => {
      const next = state.status === status ? "new" : status;
      apply({ status: next });
      await setStatus(q.id, next);
    });

  const onNote = (v: string) => {
    setNote(v);
    setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      await saveNote(q.id, v);
      setSaved("saved");
    }, 600);
  };

  const done = state.status === "practiced" || state.status === "confident";
  const cat = categoryOf(q.category);

  return (
    <article
      id={q.id}
      data-qcard
      tabIndex={-1}
      className={clsx(
        "print-plain group scroll-mt-20 rounded-2xl border bg-panel p-5 shadow-[var(--shadow)] outline-none transition sm:p-6",
        "focus-visible:ring-2 focus-visible:ring-accent/50",
        done ? "border-line opacity-[0.86]" : "border-line hover:border-line-2",
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-ink-3">
        {n !== undefined && <span className="font-mono tabular-nums text-ink-3">#{String(n).padStart(2, "0")}</span>}
        <CategoryChip id={q.category} />
        <span className={clsx("font-medium", DIFF[q.difficulty].cls)}>{DIFF[q.difficulty].label}</span>
        <span>·</span>
        <span className="capitalize">{q.type}</span>
        {q.companies.length > 0 && (
          <>
            <span>·</span>
            <span className="text-ink-2">{q.companies.join(", ")}</span>
          </>
        )}
        {q.reportedAt && <span className="text-ink-3">({q.reportedAt})</span>}
        {runBadge && (
          <span
            className={clsx(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              runBadge.latest ? "bg-accent-soft text-accent" : "border border-line text-ink-3",
            )}
          >
            {runBadge.label}
          </span>
        )}
        {showDay && (
          <Link href={q.day === "baseline" ? "/day/baseline" : `/day/${q.day}`} className="ml-auto font-mono hover:text-ink">
            {q.day}
          </Link>
        )}
      </div>

      <h3 className="font-serif text-[1.28rem] leading-snug font-[560] tracking-[-0.01em] text-ink">
        <Link href={`/q/${q.id}`} className="decoration-line-2 underline-offset-4 hover:underline">
          {q.text}
        </Link>
      </h3>

      {q.context && (
        <p className="mt-2.5 border-l-2 pl-3 text-[0.93rem] leading-relaxed whitespace-pre-line text-ink-2" style={{ borderColor: `oklch(0.75 0.1 ${cat.hue})` }}>
          {q.context}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {q.tags.map((t) => (
          <Link key={t} href={`/questions?tag=${t}`} className="rounded-md border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-3 transition hover:border-line-2 hover:text-ink-2">
            {t}
          </Link>
        ))}
      </div>

      {!hideReveal && (
        <>
          <button
            data-act="reveal"
            onClick={() => setOpen((o) => !o)}
            className="no-print mt-4 flex w-full items-center gap-2 rounded-xl border border-dashed border-line-2 px-3.5 py-2.5 text-left text-sm text-ink-2 transition hover:border-accent/60 hover:text-ink"
          >
            <Sparkles className="size-4 text-accent" />
            {open ? "Hide answer pointers" : "Try it first — then reveal answer pointers"}
            <ChevronDown className={clsx("ml-auto size-4 transition", open && "rotate-180")} />
          </button>
          <div className={clsx("print-open mt-3 rounded-xl bg-sunken/70 px-4 py-3.5 sm:px-5", !open && "hidden")}>{children}</div>
        </>
      )}

      <div className="no-print mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3.5">
        <ActBtn act="practiced" on={state.status === "practiced"} onClick={() => mark("practiced")} icon={<Check className="size-3.5" />}>
          Practiced
        </ActBtn>
        <ActBtn act="confident" on={state.status === "confident"} onClick={() => mark("confident")} icon={<Sparkles className="size-3.5" />}>
          Confident
        </ActBtn>
        <ActBtn act="revisit" on={state.status === "revisit"} onClick={() => mark("revisit")} icon={<RotateCcw className="size-3.5" />}>
          Revisit
        </ActBtn>
        <span className="mx-1 h-4 w-px bg-line" />
        <ActBtn
          act="bookmark"
          on={state.bookmarked}
          onClick={() =>
            start(async () => {
              apply({ bookmarked: !state.bookmarked });
              await toggleBookmark(q.id);
            })
          }
          icon={<Bookmark className={clsx("size-3.5", state.bookmarked && "fill-current")} />}
        >
          {state.bookmarked ? "Saved" : "Save"}
        </ActBtn>
        <ActBtn act="note" on={noteOpen} onClick={() => setNoteOpen((o) => !o)} icon={<NotebookPen className="size-3.5" />}>
          Note
        </ActBtn>
        <span className="ml-auto flex flex-wrap gap-2.5">
          {q.sources.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" title={s.title} className="flex items-center gap-1 text-xs text-ink-3 transition hover:text-accent">
              {host(s.url)}
              <ExternalLink className="size-3" />
            </a>
          ))}
        </span>
      </div>

      {noteOpen && (
        <div className="no-print mt-3">
          <textarea
            value={note}
            onChange={(e) => onNote(e.target.value)}
            placeholder="Your answer outline, gotchas, links… (markdown, autosaves)"
            rows={Math.min(14, Math.max(4, note.split("\n").length + 1))}
            className="w-full resize-y rounded-xl border border-line bg-bg px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-ink outline-none transition placeholder:text-ink-3 focus:border-accent/60"
          />
          <div className="mt-1 text-right text-[11px] text-ink-3">{saved === "saving" ? "Saving…" : saved === "saved" ? "Saved" : ""}</div>
        </div>
      )}
    </article>
  );
}

function ActBtn({ on, onClick, icon, children, act }: { on: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode; act: string }) {
  return (
    <button
      data-act={act}
      onClick={onClick}
      aria-pressed={on}
      className={clsx(
        "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition",
        on ? "bg-ink text-bg" : "text-ink-2 hover:bg-sunken hover:text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
