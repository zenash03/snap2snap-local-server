"use client";

import { useMemo, useState } from "react";
import type { Guide } from "@/lib/guides-data";
import { GuideCard } from "@/components/guide-card";
import { cn } from "@/lib/utils";
import { SpotlightGroup } from "@/components/marketing/spotlight-group";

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
      <div className="hero-in flex flex-wrap justify-center gap-2" style={{ ["--d" as string]: "560ms" }}>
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

      {/* key: restart the staggered entrance when the filter changes */}
      <SpotlightGroup key={activeCategory} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((guide, index) => {
          const featured = activeCategory === "All" && index === 0 && filtered.length > 2;
          return (
            <div key={guide.slug} className={featured ? "sm:col-span-2 lg:col-span-3" : undefined}>
              <GuideCard guide={guide} featured={featured} />
            </div>
          );
        })}
      </SpotlightGroup>
    </>
  );
}