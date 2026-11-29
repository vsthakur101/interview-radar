import Link from "next/link";
import { FileText, FolderOpen, NotebookText } from "lucide-react";
import { listLibrary } from "@/lib/queries";
import { paths } from "@/lib/paths";

export const metadata = { title: "Library" };

function size(n: number) {
  return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
}

export default function LibraryPage() {
  const items = listLibrary();
  return (
    <main className="mx-auto max-w-[980px] px-5 pt-10 pb-24 sm:px-8 lg:pt-14">
      <div className="mb-2 text-xs font-medium tracking-[0.14em] text-accent uppercase">Library</div>
      <h1 className="font-serif text-4xl font-[560] tracking-[-0.02em] text-ink sm:text-5xl">Your reading shelf</h1>
      <p className="mt-3 max-w-2xl text-ink-2">
        Drop PDFs or markdown files into <code className="rounded border border-line bg-sunken px-1.5 py-0.5 font-mono text-[13px]">{paths.library.replace(/^\/Users\/[^/]+/, "~")}</code>{" "}
        (sub-folders are fine). They open in the reader here and remember where you left off.
      </p>

      {items.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-line-2 p-12 text-center">
          <FolderOpen className="mb-3 size-8 text-ink-3" />
          <div className="font-serif text-xl text-ink">The shelf is empty</div>
          <p className="mt-1 text-sm text-ink-2">Add interview guides, book chapters or notes to the library folder and refresh.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <Link
              key={it.rel}
              href={`/library/read?path=${encodeURIComponent(it.rel)}`}
              className="group flex flex-col rounded-2xl border border-line bg-panel p-5 shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:border-line-2"
            >
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-sunken text-ink-2 transition group-hover:text-accent">
                {it.kind === "pdf" ? <FileText className="size-5" /> : <NotebookText className="size-5" />}
              </div>
              <div className="line-clamp-2 font-serif text-lg leading-snug text-ink">{it.name}</div>
              <div className="mt-auto pt-3 text-xs text-ink-3">
                {it.kind.toUpperCase()} · {size(it.size)}
                {it.page ? ` · continue at p. ${it.page}` : ""}
                {it.rel.includes("/") && <span className="block truncate font-mono">{it.rel.split("/").slice(0, -1).join("/")}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
