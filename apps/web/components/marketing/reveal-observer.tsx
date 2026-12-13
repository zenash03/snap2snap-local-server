"use client";

import { useEffect } from "react";

const SELECTOR = ".landing-reveal, [data-reveal], [data-reveal-stagger], [data-tick-list]";

/**
 * Reveals marketing sections as they scroll into view, in every browser.
 * Elements are only hidden once this has run (`html[data-reveal-ready]`), so
 * without JavaScript, or with reduced motion, everything simply shows.
 */
export function RevealObserver() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }
    );

    const watch = () => {
      document.querySelectorAll(SELECTOR).forEach((el) => {
        if (el.classList.contains("is-revealed")) return;
        // Already on screen at load: show it straight away, no flash.
        const rect = el.getBoundingClientRect();
        if (!root.hasAttribute("data-reveal-ready") && rect.top < window.innerHeight * 0.9) {
          el.classList.add("is-revealed");
          return;
        }
        io.observe(el);
      });
    };

    watch();
    root.setAttribute("data-reveal-ready", "");
    // Sections rendered later (client components, route changes) get picked up too.
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        watch();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(queued);
      io.disconnect();
      mo.disconnect();
      root.removeAttribute("data-reveal-ready");
    };
  }, []);

  return null;
}
