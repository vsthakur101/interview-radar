"use client";

import dynamic from "next/dynamic";

// PDF.js needs browser APIs, so the viewer is client-only.
export const PdfViewerLoader = dynamic(() => import("./PdfViewer").then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => <div className="grid h-dvh place-items-center text-sm text-ink-3">Opening PDF…</div>,
});
