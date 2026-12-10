"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { PublicHeader } from "@/components/public-header";

export function HelpHero({
  variant = "compact",
  heading,
}: {
  variant?: "home" | "compact";
  heading?: string;
}) {
  return (
    <>
      <PublicHeader />
      <div className="landing-brand-block bg-gradient-to-b from-brand-purple to-[var(--brand-purple-strong)] px-4 pb-10 pt-8 sm:px-6 lg:px-8">
        {variant === "home" && heading && (
          <h1 className="mx-auto max-w-2xl text-4xl leading-tight text-white sm:text-5xl">
            {heading}
          </h1>
        )}

        <div
          className={cn(
            "mx-auto max-w-3xl",
            variant === "home" ? "mt-8" : "mt-0"
          )}
        >
          <div className="flex items-center gap-3 rounded-2xl bg-white/15 px-5 py-4 text-white/80 backdrop-blur-sm transition focus-within:bg-white/25">
            <Search className="h-4 w-4 shrink-0" />
            <input
              type="text"
              placeholder="Search for articles…"
              className="w-full bg-transparent text-sm text-white placeholder:text-white/70 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </>
  );
}
