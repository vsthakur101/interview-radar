"use client";

import { useEffect, useId, useRef, useState } from "react";

export function Mermaid({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const mermaid = (await import("mermaid")).default;
      const dark = document.documentElement.classList.contains("dark");
      mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", fontFamily: "inherit", securityLevel: "strict" });
      try {
        const { svg } = await mermaid.render(`m${id}${Date.now()}`, chart);
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    };
    render();
    const obs = new MutationObserver(render);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelled = true;
      obs.disconnect();
    };
  }, [chart, id]);

  if (error) {
    return (
      <pre className="text-xs">
        <code>{chart}</code>
      </pre>
    );
  }
  return <div ref={ref} className="mermaid-wrap my-4 overflow-x-auto rounded-lg border border-line bg-panel p-4" />;
}
