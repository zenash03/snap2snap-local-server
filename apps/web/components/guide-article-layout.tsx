"use client";

import { useEffect, useState } from "react";
import type { Guide } from "@/lib/guides-data";
import { cn } from "@/lib/utils";

type GuideArticleLayoutProps = {
  guide: Guide;
  children: React.ReactNode;
};

const COMMENTS_SECTION_ID = "guide-comments";

export function GuideArticleLayout({ guide, children }: GuideArticleLayoutProps) {
  const [activeId, setActiveId] = useState(guide.sections[0]?.id ?? "");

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
    <article className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
      {/* ─── Header ─── */}
      <header className="max-w-3xl">
        <div className="flex items-center gap-3 text-xs">
          <span className="rounded-full bg-muted px-3 py-1 font-medium text-foreground">
            {guide.category}
          </span>
          <span className="text-muted-foreground">{guide.readTime}</span>
        </div>

        <h1 className="mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.055em] sm:text-5xl lg:text-6xl">
          {guide.title}
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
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
                        "-ml-px block w-full border-l-2 py-1.5 pl-4 text-left text-sm leading-snug transition-colors",
                        active
                          ? "border-[var(--highlight)] font-semibold text-foreground"
                          : "border-transparent text-muted-foreground hover:text-foreground"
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
            {guide.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                  {section.title}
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