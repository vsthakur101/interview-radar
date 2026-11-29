"use client";

import { useEffect } from "react";

export function DocTocSpy() {
  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLElement>(".prose :is(h2,h3,h4)[id]")];
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          document.querySelectorAll("[data-doc-toc]").forEach((a) => a.classList.remove("!text-accent"));
          document.querySelector(`[data-doc-toc="${en.target.id}"]`)?.classList.add("!text-accent");
        }
      },
      { rootMargin: "-10% 0px -75% 0px" },
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, []);
  return null;
}
