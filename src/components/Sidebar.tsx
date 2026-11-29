"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, Dumbbell, Library, Radar, Search, Sun, Moon, ListChecks } from "lucide-react";
import { useEffect, useState } from "react";
import clsx from "clsx";

const NAV = [
  { href: "/", label: "Today", icon: Radar },
  { href: "/timeline", label: "Timeline", icon: CalendarDays },
  { href: "/questions", label: "All questions", icon: ListChecks },
  { href: "/practice", label: "Practice", icon: Dumbbell },
  { href: "/library", label: "Library", icon: Library },
];

export function Sidebar({ total, done, streak, latestDay }: { total: number; done: number; streak: number; latestDay: string | null }) {
  const pathname = usePathname();
  const pct = total ? Math.round((done / total) * 100) : 0;
  const active = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/day/") : pathname.startsWith(href));

  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-panel/60 px-3 py-5 md:flex">
      <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
        <span className="grid size-8 place-items-center rounded-lg bg-ink text-bg">
          <Radar className="size-4.5" strokeWidth={2.2} />
        </span>
        <span className="leading-tight">
          <span className="block font-serif text-[17px] font-semibold tracking-tight">Interview Radar</span>
          <span className="block text-[11px] text-ink-3">Senior frontend · daily</span>
        </span>
      </Link>

      <button
        onClick={() => window.dispatchEvent(new Event("open-palette"))}
        className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 text-sm text-ink-3 transition hover:border-line-2 hover:text-ink-2"
      >
        <Search className="size-3.5" />
        Search…
        <kbd className="ml-auto rounded border border-line px-1.5 font-mono text-[10px]">⌘K</kbd>
      </button>

      <nav className="space-y-0.5">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={clsx(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition",
              active(href) ? "bg-sunken font-medium text-ink" : "text-ink-2 hover:bg-sunken/60 hover:text-ink",
            )}
          >
            <Icon className="size-4" strokeWidth={active(href) ? 2.2 : 1.8} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-auto space-y-3 px-2">
        <div>
          <div className="mb-1.5 flex justify-between text-[11px] text-ink-3">
            <span>Practiced</span>
            <span className="tabular-nums">
              {done}/{total}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] text-ink-3">
          <span className="flex items-center gap-1.5">
            <BookOpen className="size-3.5" />
            {streak > 0 ? `${streak}-day streak` : "No streak yet"}
          </span>
          <ThemeToggle />
        </div>
        {latestDay && <div className="text-[11px] text-ink-3">Last update · {latestDay}</div>}
      </div>
    </aside>
  );
}

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const flip = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };
  return (
    <button onClick={flip} aria-label="Toggle theme" className="rounded-md p-1 text-ink-3 transition hover:bg-sunken hover:text-ink">
      {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
    </button>
  );
}
