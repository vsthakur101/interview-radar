"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarDays, Dumbbell, Hash, Library, ListChecks, Moon, Radar, FileQuestion } from "lucide-react";
import { categoryOf } from "@/lib/taxonomy";

type Result = {
  questions: { id: string; text: string; day: string; category: string }[];
  tags: { name: string; n: number }[];
  days: { day: string; label: string; count: number }[];
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Result>({ questions: [], tags: [], days: [] });
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !(e.target as HTMLElement).closest("input, textarea")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then(setRes)
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, open]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  if (!open) return null;

  const item = "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-2 data-[selected=true]:bg-sunken data-[selected=true]:text-ink";
  const group = "px-1 pb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-ink-3 [&_[cmdk-group-heading]]:uppercase";

  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[12vh] backdrop-blur-[2px]" onClick={() => setOpen(false)}>
      <Command
        shouldFilter={false}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl"
      >
        <Command.Input
          autoFocus
          value={q}
          onValueChange={setQ}
          placeholder="Search questions, tags, days…"
          className="w-full border-b border-line bg-transparent px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-ink-3"
        />
        <Command.List className="max-h-[60vh] overflow-y-auto py-2">
          <Command.Empty className="px-4 py-6 text-center text-sm text-ink-3">Nothing found.</Command.Empty>
          {!q && (
            <Command.Group heading="Go to" className={group}>
              {[
                { href: "/", label: "Today", icon: Radar },
                { href: "/timeline", label: "Timeline", icon: CalendarDays },
                { href: "/questions", label: "All questions", icon: ListChecks },
                { href: "/practice", label: "Practice", icon: Dumbbell },
                { href: "/library", label: "Library", icon: Library },
              ].map(({ href, label, icon: Icon }) => (
                <Command.Item key={href} value={`nav-${href}`} onSelect={() => go(href)} className={item}>
                  <Icon className="size-4 text-ink-3" /> {label}
                </Command.Item>
              ))}
              <Command.Item
                value="theme"
                onSelect={() => {
                  const next = !document.documentElement.classList.contains("dark");
                  document.documentElement.classList.toggle("dark", next);
                  localStorage.setItem("theme", next ? "dark" : "light");
                  setOpen(false);
                }}
                className={item}
              >
                <Moon className="size-4 text-ink-3" /> Toggle dark mode
              </Command.Item>
            </Command.Group>
          )}
          {res.questions.length > 0 && (
            <Command.Group heading="Questions" className={group}>
              {res.questions.map((x) => (
                <Command.Item key={x.id} value={x.id} onSelect={() => go(`/q/${x.id}`)} className={item}>
                  <span className="cat-dot size-2 shrink-0 rounded-full" style={{ "--h": categoryOf(x.category).hue } as React.CSSProperties} />
                  <span className="line-clamp-1 flex-1">{x.text}</span>
                  <span className="font-mono text-[11px] text-ink-3">{x.day}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {res.tags.length > 0 && (
            <Command.Group heading="Tags" className={group}>
              {res.tags.map((t) => (
                <Command.Item key={t.name} value={`tag-${t.name}`} onSelect={() => go(`/questions?tag=${t.name}`)} className={item}>
                  <Hash className="size-4 text-ink-3" /> <span className="flex-1 font-mono text-[13px]">{t.name}</span>
                  <span className="text-[11px] text-ink-3">{t.n}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {res.days.length > 0 && (
            <Command.Group heading="Days" className={group}>
              {res.days.map((d) => (
                <Command.Item key={d.day} value={`day-${d.day}`} onSelect={() => go(`/day/${d.day}`)} className={item}>
                  <FileQuestion className="size-4 text-ink-3" /> <span className="flex-1">{d.label}</span>
                  <span className="text-[11px] text-ink-3">{d.count}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
      </Command>
    </div>
  );
}
