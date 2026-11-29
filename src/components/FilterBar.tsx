"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import clsx from "clsx";

type Opt = { value: string; label: string };

export function FilterBar({
  categories,
  types,
  companies,
  tags,
}: {
  categories: Opt[];
  types: Opt[];
  companies: Opt[];
  tags: { name: string; n: number }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  const first = useRef(true);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => set({ q: q.trim() || null }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = ["category", "type", "difficulty", "status", "company", "tag", "saved", "q"].some((k) => sp.get(k));

  return (
    <div className={clsx("space-y-3 transition", pending && "opacity-70")}>
      <label className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5 shadow-[var(--shadow)] focus-within:border-accent/60">
        <Search className="size-4 text-ink-3" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search questions and answer pointers…  e.g. “virtualization”, “useEffect cleanup”, “CRDT”"
          className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Clear search" className="text-ink-3 hover:text-ink">
            <X className="size-4" />
          </button>
        )}
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Select label="Category" value={sp.get("category")} options={categories} onChange={(v) => set({ category: v })} />
        <Select label="Type" value={sp.get("type")} options={types} onChange={(v) => set({ type: v })} />
        <Select
          label="Difficulty"
          value={sp.get("difficulty")}
          options={[
            { value: "easy", label: "Easy" },
            { value: "medium", label: "Medium" },
            { value: "hard", label: "Hard" },
          ]}
          onChange={(v) => set({ difficulty: v })}
        />
        <Select
          label="Status"
          value={sp.get("status")}
          options={[
            { value: "new", label: "Not practiced" },
            { value: "practiced", label: "Practiced" },
            { value: "confident", label: "Confident" },
            { value: "revisit", label: "Revisit" },
          ]}
          onChange={(v) => set({ status: v })}
        />
        <Select label="Company" value={sp.get("company")} options={companies} onChange={(v) => set({ company: v })} />
        <button
          onClick={() => set({ saved: sp.get("saved") ? null : "1" })}
          className={clsx("rounded-lg border px-2.5 py-1.5 text-xs font-medium transition", sp.get("saved") ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-line-2")}
        >
          Saved only
        </button>
        <Select
          label="Sort"
          value={sp.get("sort")}
          options={[
            { value: "newest", label: "Newest" },
            { value: "oldest", label: "Oldest" },
          ]}
          onChange={(v) => set({ sort: v })}
          placeholder={sp.get("q") ? "Relevance" : "Newest"}
        />
        {active && (
          <button
            onClick={() => {
              setQ("");
              start(() => router.replace(pathname, { scroll: false }));
            }}
            className="text-xs text-ink-3 underline underline-offset-4 hover:text-ink"
          >
            Clear all
          </button>
        )}
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.slice(0, 28).map((t) => {
            const on = sp.get("tag") === t.name;
            return (
              <button
                key={t.name}
                onClick={() => set({ tag: on ? null : t.name })}
                className={clsx(
                  "rounded-md border px-1.5 py-0.5 font-mono text-[11px] transition",
                  on ? "border-accent bg-accent text-white" : "border-line text-ink-3 hover:border-line-2 hover:text-ink-2",
                )}
              >
                {t.name} <span className="opacity-60">{t.n}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  value: string | null;
  options: Opt[];
  onChange: (v: string | null) => void;
  placeholder?: string;
}) {
  return (
    <label className={clsx("relative flex items-center rounded-lg border text-xs transition", value ? "border-ink/40 bg-sunken text-ink" : "border-line text-ink-2 hover:border-line-2")}>
      <span className="pl-2.5 text-ink-3">{label}:</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="cursor-pointer appearance-none bg-transparent py-1.5 pr-3 pl-1 font-medium outline-none">
        <option value="">{placeholder ?? "Any"}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
