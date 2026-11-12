"use client";

import { useMemo, useState } from "react";
import type { Guide } from "@/lib/guides-data";
import { GuideCard } from "@/components/guide-card";
import { cn } from "@/lib/utils";

export function GuidesGrid({ guides }: { guides: Guide[] }) {
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(guides.map((guide) => guide.category)))],
    [guides]
  );
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered =
    activeCategory === "All"
      ? guides
      : guides.filter((guide) => guide.category === activeCategory);

  return (
    <>
      <div className="flex flex-wrap justify-center gap-2">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={activeCategory === category}
            onClick={() => setActiveCategory(category)}
            className={cn(
              "rounded-full border px-4 py-2 text-xs font-medium transition",
              activeCategory === category
                ? "border-[var(--highlight)] bg-[var(--highlight)] text-[var(--highlight-foreground)]"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((guide) => (
          <GuideCard key={guide.slug} guide={guide} />
        ))}
      </div>
    </>
  );
}