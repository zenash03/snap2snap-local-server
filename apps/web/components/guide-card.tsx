import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Guide } from "@/lib/guides-data";

/* Shared by the guides grid and the "related guides" section. */
export function GuideCard({ guide }: { guide: Guide }) {
  return (
    <Link
      href={`/guides/${guide.slug}`}
      className="group flex h-full flex-col rounded-[1.5rem] border border-border bg-card p-6 text-card-foreground transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-foreground">
          {guide.category}
        </span>
        <span className="text-xs text-muted-foreground">{guide.readTime}</span>
      </div>

      <h3 className="mt-8 text-xl font-semibold leading-snug tracking-[-0.03em]">
        {guide.title}
      </h3>
      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
        {guide.excerpt}
      </p>

      <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-foreground">
        Read guide
        <ArrowUpRight
          aria-hidden="true"
          className="size-4 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 dark:text-[var(--highlight)]"
        />
      </div>
    </Link>
  );
}