import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Camera,
  Lock,
  QrCode,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { Guide } from "@/lib/guides-data";
import { cn } from "@/lib/utils";

/** Icon and colours for each guide category. */
const CATEGORY_STYLE: Record<string, { icon: LucideIcon; from: string; to: string }> = {
  Moderation: { icon: ShieldCheck, from: "#642AEE", to: "#A78BFA" },
  "QR & printing": { icon: QrCode, from: "#0F766E", to: "#34D399" },
  Features: { icon: Camera, from: "#BE185D", to: "#F472B6" },
  Privacy: { icon: Lock, from: "#1D4ED8", to: "#60A5FA" },
  Planning: { icon: CalendarClock, from: "#B45309", to: "#FBBF24" },
};

const fallbackStyle = { icon: BookOpen, from: "#642AEE", to: "#C2F22C" };

/* Shared by the guides grid and the "related guides" section. */
export function GuideCard({ guide, featured = false }: { guide: Guide; featured?: boolean }) {
  const style = CATEGORY_STYLE[guide.category] ?? fallbackStyle;
  const Icon = style.icon;

  return (
    <Link
      href={`/guides/${guide.slug}`}
      className={cn(
        "spot-card group flex h-full overflow-hidden rounded-[1.5rem] border border-border bg-card text-card-foreground",
        featured ? "flex-col md:flex-row" : "flex-col"
      )}
    >
      {/* Illustrated header */}
      <div
        aria-hidden="true"
        className={cn("relative shrink-0 overflow-hidden", featured ? "h-44 md:h-auto md:w-[42%]" : "h-36")}
        style={{ background: `linear-gradient(135deg, ${style.from}, ${style.to})` }}
      >
        <div className="absolute -left-6 -top-8 size-32 rounded-full bg-white/15 blur-2xl transition-transform duration-700 group-hover:translate-x-8" />
        <div className="absolute -bottom-10 -right-6 size-36 rounded-full bg-black/15 blur-2xl" />
        {/* dotted grid */}
        <div
          className="absolute inset-0 opacity-25"
          style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)", backgroundSize: "14px 14px" }}
        />
        <span
          className={cn(
            "float-soft absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-3xl bg-white/90 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110",
            featured ? "size-20" : "size-16"
          )}
          style={{ color: style.from }}
        >
          <Icon className={featured ? "size-9" : "size-7"} strokeWidth={1.9} />
        </span>
        <span className="absolute left-4 top-4 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">
          {guide.category}
        </span>
      </div>

      <div className={cn("flex flex-1 flex-col p-6", featured && "md:p-9")}>
        <div className="flex items-center justify-between gap-3">
          {featured ? (
            <span className="rounded-full bg-[var(--highlight)] px-3 py-1 text-[11px] font-bold text-[var(--highlight-foreground)]">
              Start here
            </span>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted-foreground">{guide.readTime}</span>
        </div>

        <h3
          className={cn(
            "mt-4 font-semibold leading-snug tracking-[-0.03em]",
            featured ? "text-2xl md:text-3xl" : "text-xl"
          )}
        >
          {guide.title}
        </h3>
        <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{guide.excerpt}</p>

        <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-foreground">
          Read guide
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 dark:text-[var(--highlight)]"
          />
        </div>
      </div>
    </Link>
  );
}
