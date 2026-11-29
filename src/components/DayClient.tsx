"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Printer } from "lucide-react";

export function DayToolbar() {
  const [all, setAll] = useState(false);
  const toggle = () => {
    const next = !all;
    setAll(next);
    window.dispatchEvent(new CustomEvent("reveal-all", { detail: next }));
  };
  return (
    <>
      <button onClick={toggle} className="no-print flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-bg transition hover:opacity-90">
        {all ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        {all ? "Hide all answers" : "Reveal all answers"}
      </button>
      <button onClick={() => window.print()} className="no-print flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-2 transition hover:border-line-2 hover:text-ink">
        <Printer className="size-3.5" /> Export PDF
      </button>
    </>
  );
}

export function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setP(max > 0 ? h.scrollTop / max : 0);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div className="no-print fixed inset-x-0 top-0 z-40 h-0.5">
      <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${p * 100}%` }} />
    </div>
  );
}

/** j/k to move between question cards; space/p/c/r/s/n act on the focused one. Highlights the TOC entry in view. */
export function DayKeys() {
  useEffect(() => {
    const cards = () => [...document.querySelectorAll<HTMLElement>("[data-qcard]")];
    let current = -1;

    const focus = (i: number) => {
      const list = cards();
      if (!list.length) return;
      current = Math.max(0, Math.min(list.length - 1, i));
      list[current].focus({ preventScroll: true });
      list[current].scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, [contenteditable]")) return;
      const list = cards();
      const active = list.findIndex((c) => c === document.activeElement || c.contains(document.activeElement));
      if (active >= 0) current = active;
      const act = (name: string) => list[current]?.querySelector<HTMLButtonElement>(`[data-act="${name}"]`)?.click();
      switch (e.key) {
        case "j": focus(current + 1); break;
        case "k": focus(current - 1); break;
        case " ": if (current >= 0) { e.preventDefault(); act("reveal"); } break;
        case "p": act("practiced"); break;
        case "c": act("confident"); break;
        case "r": act("revisit"); break;
        case "s": act("bookmark"); break;
        case "n": act("note"); break;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          document.querySelectorAll("[data-toc]").forEach((a) => a.classList.remove("!text-accent", "font-medium"));
          document.querySelector(`[data-toc="${en.target.id}"]`)?.classList.add("!text-accent", "font-medium");
        }
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    cards().forEach((c) => io.observe(c));

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      io.disconnect();
    };
  }, []);
  return null;
}
