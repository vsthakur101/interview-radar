import { Markdown, extractHeadings } from "./Markdown";
import { ReadingProgress } from "./DayClient";
import { DocTocSpy } from "./DocTocSpy";

/** Full markdown document with sticky contents and reading progress. */
export async function DocReader({ source, header, maxDepth = 3 }: { source: string; header?: React.ReactNode; maxDepth?: number }) {
  const body = source.replace(/^---\n[\s\S]*?\n---\n/, "");
  const headings = (await extractHeadings(body, maxDepth)).filter((h) => h.depth > 1);
  return (
    <div className="mx-auto flex max-w-[1180px] gap-12 px-5 pt-8 pb-24 sm:px-8 lg:pt-12">
      <ReadingProgress />
      <main className="min-w-0 flex-1 lg:max-w-[72ch]">
        {header}
        <Markdown raw>{body}</Markdown>
      </main>
      {headings.length > 2 && (
        <aside className="no-print sticky top-10 hidden h-[calc(100dvh-5rem)] w-60 shrink-0 overflow-y-auto pb-10 lg:block">
          <div className="mb-3 text-xs font-medium tracking-[0.12em] text-ink-3 uppercase">Contents</div>
          <ol className="space-y-1.5 border-l border-line text-[13px]">
            {headings.map((h) => (
              <li key={h.id} style={{ paddingLeft: `${(h.depth - 2) * 0.85 + 0.85}rem` }}>
                <a href={`#${h.id}`} data-doc-toc={h.id} className={`line-clamp-2 leading-snug text-ink-2 transition hover:text-ink ${h.depth === 2 ? "font-medium text-ink" : ""}`}>
                  {h.text}
                </a>
              </li>
            ))}
          </ol>
          <DocTocSpy />
        </aside>
      )}
    </div>
  );
}
