"use client";

import { useEffect, useRef, useState } from "react";
import type { Guide } from "@/lib/guides-data";
import { cn } from "@/lib/utils";

type GuideArticleLayoutProps = {
  guide: Guide;
  children: React.ReactNode;
};

const COMMENTS_SECTION_ID = "guide-comments";

export function GuideArticleLayout({ guide, children }: GuideArticleLayoutProps) {
  const [activeId, setActiveId] = useState(guide.sections[0]?.id ?? "");
  const progressRef = useRef<HTMLDivElement>(null);

  // Reading progress bar: written straight to the DOM so scrolling never re-renders.
  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const tocItems = [
    ...guide.sections.map((section) => ({
      id: section.id,
      title: section.title,
    })),
    { id: COMMENTS_SECTION_ID, title: "Comments" },
  ];

  // Highlight the section currently in view (comments included)
  useEffect(() => {
    const ids = [...guide.sections.map((section) => section.id), COMMENTS_SECTION_ID];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [guide.sections]);

  function scrollToSection(id: string) {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(id);
    }
  }

  return (
    <article className="relative mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
      {/* ─── Reading progress ─── */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-1">
        <div
          ref={progressRef}
          className="h-full origin-left bg-gradient-to-r from-brand-purple via-[#A78BFA] to-[var(--highlight)]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* ─── Header ─── */}
      <header className="relative max-w-3xl">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-20 -z-10">
          <div className="hero-aurora size-[22rem] rounded-full bg-brand-purple/25 blur-[110px]" />
        </div>
        <div className="hero-in flex items-center gap-3 text-xs">
          <span className="rounded-full bg-[var(--highlight)] px-3 py-1 font-bold text-[var(--highlight-foreground)]">
            {guide.category}
          </span>
          <span className="text-muted-foreground">{guide.readTime}</span>
          <span className="text-muted-foreground">· {guide.sections.length} sections</span>
        </div>

        <h1 style={{ ["--d" as string]: "120ms" }} className="hero-in mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.055em] sm:text-5xl lg:text-6xl">
          {guide.title}
        </h1>

        <p style={{ ["--d" as string]: "260ms" }} className="hero-in mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
          {guide.excerpt}
        </p>
      </header>

      {/* ─── Body ─── */}
      <div className="mt-12 grid gap-10 border-t border-border pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:block">
          <nav aria-label="Table of contents" className="sticky top-28 space-y-4">
            <p className="text-xs font-semibold text-muted-foreground">On this page</p>

            <ul className="space-y-1 border-l border-border">
              {tocItems.map((item) => {
                const active = activeId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "-ml-px block w-full border-l-2 py-1.5 pl-4 text-left text-sm leading-snug transition-all duration-300",
                        active
                          ? "translate-x-1 border-[var(--highlight)] font-semibold text-foreground"
                          : "border-transparent text-muted-foreground hover:translate-x-0.5 hover:text-foreground"
                      )}
                    >
                      {item.title}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0 max-w-2xl">
          <div className="space-y-12">
            {guide.sections.map((section, index) => (
              <section key={section.id} id={section.id} data-reveal className="scroll-mt-28">
                <h2 className="flex items-start gap-4 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold tracking-normal transition-colors duration-300 sm:size-10",
                      activeId === section.id
                        ? "bg-[var(--highlight)] text-[var(--highlight-foreground)]"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{section.title}</span>
                </h2>
                <div className="mt-4 space-y-5 text-base leading-8 text-foreground/80">
                  {section.paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {children}
        </div>
      </div>
    </article>
  );
}