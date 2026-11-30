"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Document, Page, pdfjs } from "react-pdf";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ArrowLeft, ChevronDown, ChevronUp, Minus, MoonStar, PanelLeft, Plus, Search, ScanLine, X } from "lucide-react";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { saveReadingState } from "@/app/actions";

// Must be set in the same module that renders <Document>. Copied to /public by postinstall.
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function PdfViewer({ rel, name, initialPage }: { rel: string; name: string; initialPage: number }) {
  const url = useMemo(() => `/api/library?path=${encodeURIComponent(rel)}`, [rel]);
  const scroller = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [num, setNum] = useState(0);
  const [ratio, setRatio] = useState(1.294); // height / width of page 1
  const [boxWidth, setBoxWidth] = useState(800);
  const [zoom, setZoom] = useState(1); // 1 = fit width (capped)
  const [page, setPage] = useState(initialPage);
  const [pageDraft, setPageDraft] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState(true);
  const [night, setNight] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<number[] | null>(null);
  const [hitIdx, setHitIdx] = useState(0);
  const [searching, setSearching] = useState(false);
  const [visible, setVisible] = useState<Set<number>>(new Set([initialPage]));
  const searchRef = useRef<HTMLInputElement>(null);
  const restored = useRef(false);

  const width = Math.round(Math.min(boxWidth - 48, 980) * zoom);
  const pageH = Math.round(width * ratio);

  // measure the scroll area
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onLoad = useCallback(async (pdf: PDFDocumentProxy) => {
    setDoc(pdf);
    setNum(pdf.numPages);
    const p1 = await pdf.getPage(1);
    const vp = p1.getViewport({ scale: 1 });
    setRatio(vp.height / vp.width);
  }, []);

  const goTo = useCallback((n: number, smooth = true) => {
    const el = document.getElementById(`pdf-p${n}`);
    if (el) el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, []);

  // restore last page once layout is known
  useEffect(() => {
    if (!num || restored.current) return;
    restored.current = true;
    requestAnimationFrame(() => goTo(Math.min(initialPage, num), false));
  }, [num, initialPage, goTo]);

  // track which pages are near the viewport (render only those) and which is current
  useEffect(() => {
    if (!num || !scroller.current) return;
    const root = scroller.current;
    const near = new IntersectionObserver(
      (entries) =>
        setVisible((prev) => {
          const next = new Set(prev);
          for (const e of entries) {
            const n = Number((e.target as HTMLElement).dataset.page);
            if (e.isIntersecting) next.add(n);
            else next.delete(n);
          }
          return next;
        }),
      { root, rootMargin: "1200px 0px" },
    );
    const current = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setPage(Number((e.target as HTMLElement).dataset.page));
      },
      { root, rootMargin: "-45% 0px -50% 0px" },
    );
    root.querySelectorAll("[data-page]").forEach((el) => {
      near.observe(el);
      current.observe(el);
    });
    return () => {
      near.disconnect();
      current.disconnect();
    };
  }, [num, pageH]);

  // persist position
  useEffect(() => {
    if (!restored.current) return;
    const t = setTimeout(() => saveReadingState(rel, page, null), 800);
    document.getElementById(`pdf-t${page}`)?.scrollIntoView({ block: "nearest" });
    return () => clearTimeout(t);
  }, [page, rel]);

  const runSearch = async () => {
    if (!doc || !query.trim()) {
      setHits(null);
      return;
    }
    setSearching(true);
    const needle = query.trim().toLowerCase().replace(/\s+/g, " ");
    const found: number[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      const text = tc.items
        .map((it) => ("str" in it ? it.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .toLowerCase();
      if (text.includes(needle)) found.push(i);
    }
    setHits(found);
    setHitIdx(0);
    setSearching(false);
    if (found.length) goTo(found[0]);
  };

  const stepHit = (d: number) => {
    if (!hits?.length) return;
    const i = (hitIdx + d + hits.length) % hits.length;
    setHitIdx(i);
    goTo(hits[i]);
  };

  const highlighter = useMemo(() => {
    const q = query.trim();
    if (!q || !hits) return undefined;
    const re = new RegExp(escapeRe(escapeHtml(q)), "gi");
    return ({ str }: { str: string }) => escapeHtml(str).replace(re, (m) => `<mark class="pdf-hit">${m}</mark>`);
  }, [query, hits]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goTo(Math.min(num, page + 1));
      }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goTo(Math.max(1, page - 1));
      }
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)));
      else if (e.key === "-") setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)));
      else if (e.key === "0") setZoom(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, num, page]);

  const btn = "grid size-8 place-items-center rounded-lg text-ink-2 transition hover:bg-sunken hover:text-ink disabled:opacity-40";

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 border-b border-line bg-panel/80 px-3 backdrop-blur">
        <Link href="/library" className={btn} aria-label="Back to library">
          <ArrowLeft className="size-4" />
        </Link>
        <button className={clsx(btn, thumbs && "bg-sunken text-ink")} onClick={() => setThumbs((t) => !t)} aria-label="Toggle thumbnails">
          <PanelLeft className="size-4" />
        </button>
        <div className="mx-1 min-w-0 flex-1 truncate font-serif text-[15px] text-ink">{name}</div>

        <form
          className="flex shrink-0 items-center gap-1 text-sm whitespace-nowrap text-ink-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.max(1, Math.min(num, Number(pageDraft) || page));
            setPageDraft(null);
            goTo(n);
          }}
        >
          <input value={pageDraft ?? String(page)} onChange={(e) => setPageDraft(e.target.value)} onBlur={() => setPageDraft(null)} className="w-11 rounded-md border border-line bg-bg px-1.5 py-1 text-center tabular-nums outline-none focus:border-accent/60" />
          <span className="tabular-nums text-ink-3">/ {num || "…"}</span>
        </form>

        <div className="mx-2 h-5 w-px bg-line" />
        <button className={btn} onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))} aria-label="Zoom out">
          <Minus className="size-4" />
        </button>
        <button onClick={() => setZoom(1)} className="w-12 rounded-md py-1 text-center text-xs tabular-nums text-ink-2 hover:bg-sunken" title="Fit width (0)">
          {Math.round(zoom * 100)}%
        </button>
        <button className={btn} onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))} aria-label="Zoom in">
          <Plus className="size-4" />
        </button>
        <button className={btn} onClick={() => setZoom(1)} aria-label="Fit width">
          <ScanLine className="size-4" />
        </button>
        <button className={clsx(btn, night && "bg-sunken text-ink")} onClick={() => setNight((n) => !n)} aria-label="Night reading">
          <MoonStar className="size-4" />
        </button>

        <div className="mx-2 h-5 w-px bg-line" />
        <form
          className="flex items-center gap-1 rounded-lg border border-line bg-bg px-2 focus-within:border-accent/60"
          onSubmit={(e) => {
            e.preventDefault();
            if (hits && hits.length) stepHit(1);
            else runSearch();
          }}
        >
          <Search className="size-3.5 text-ink-3" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHits(null);
            }}
            placeholder="Find in PDF  ⌘F"
            className="w-36 bg-transparent py-1 text-sm text-ink outline-none placeholder:text-ink-3 lg:w-48"
          />
          {searching && <span className="text-[11px] text-ink-3">…</span>}
          {hits && (
            <>
              <span className="text-[11px] whitespace-nowrap text-ink-3 tabular-nums">{hits.length ? `${hitIdx + 1}/${hits.length} pages` : "0"}</span>
              <button type="button" className="text-ink-3 hover:text-ink" onClick={() => stepHit(-1)} aria-label="Previous match">
                <ChevronUp className="size-3.5" />
              </button>
              <button type="button" className="text-ink-3 hover:text-ink" onClick={() => stepHit(1)} aria-label="Next match">
                <ChevronDown className="size-3.5" />
              </button>
              <button
                type="button"
                className="text-ink-3 hover:text-ink"
                onClick={() => {
                  setQuery("");
                  setHits(null);
                }}
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            </>
          )}
        </form>
      </header>

      <Document file={url} onLoadSuccess={onLoad} loading={null} error={<div className="p-10 text-center text-ink-2">Couldn&apos;t open this PDF.</div>} className="flex min-h-0 flex-1">
        {thumbs && num > 0 && (
          <nav className="w-44 shrink-0 overflow-y-auto border-r border-line bg-panel/50 px-3 py-4">
            {Array.from({ length: num }, (_, i) => i + 1).map((n) => (
              <button key={n} id={`pdf-t${n}`} onClick={() => goTo(n)} className="mb-3 block w-full text-center">
                <div className={clsx("overflow-hidden rounded-md border-2 bg-white transition", n === page ? "border-accent" : "border-transparent hover:border-line-2", night && "invert-[0.88] hue-rotate-180")} style={{ height: Math.round(132 * ratio) }}>
                  {(Math.abs(n - page) < 12 || hits?.includes(n)) && <Page pageNumber={n} width={132} renderTextLayer={false} renderAnnotationLayer={false} loading={null} />}
                </div>
                <span className={clsx("mt-1 block text-[11px] tabular-nums", n === page ? "font-medium text-accent" : "text-ink-3", hits?.includes(n) && "underline decoration-2 underline-offset-2")}>{n}</span>
              </button>
            ))}
          </nav>
        )}
        <div ref={scroller} className="min-w-0 flex-1 overflow-auto bg-sunken">
          <div className="mx-auto flex flex-col items-center gap-5 px-6 py-6" style={{ width: Math.max(width + 48, 0) }}>
            {Array.from({ length: num }, (_, i) => i + 1).map((n) => (
              <div
                key={n}
                id={`pdf-p${n}`}
                data-page={n}
                className={clsx("relative scroll-mt-4 overflow-hidden rounded-sm bg-white shadow-[0_1px_3px_rgb(0_0_0/0.12),0_8px_24px_-12px_rgb(0_0_0/0.25)]", night && "invert-[0.88] hue-rotate-180")}
                style={{ width, height: pageH }}
              >
                {visible.has(n) && <Page pageNumber={n} width={width} loading={null} customTextRenderer={highlighter} />}
              </div>
            ))}
          </div>
        </div>
      </Document>
    </div>
  );
}
