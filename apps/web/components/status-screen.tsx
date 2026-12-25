import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Full-page message used by the 404 and error screens: logo, a big code,
 * a heading, a short explanation and one or two ways back.
 */
export function StatusScreen({
  code,
  title,
  description,
  actions,
}: {
  code: string;
  title: string;
  description: string;
  actions: ReactNode;
}) {
  return (
    <main className="landing-shell relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-6 py-16 text-center text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="hero-aurora absolute -left-24 top-10 size-[26rem] rounded-full bg-brand-purple/30 blur-[120px]" />
        <div className="hero-aurora hero-aurora-alt absolute -right-20 bottom-0 size-[22rem] rounded-full bg-[var(--highlight)]/10 blur-[120px]" />
      </div>

      <Link href="/" className="hero-in relative mb-10 inline-flex items-center gap-2.5" aria-label="Snap2Snap home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/snap2snap-logo.svg" alt="" className="size-9" />
        <span className="text-lg font-semibold tracking-[-0.03em]">Snap2Snap</span>
      </Link>

      <p
        aria-hidden="true"
        style={{ ["--d" as string]: "80ms" }}
        className="hero-in relative bg-gradient-to-br from-brand-purple via-[#A78BFA] to-[var(--highlight)] bg-clip-text text-[clamp(5rem,18vw,9rem)] font-bold leading-none tracking-[-0.06em] text-transparent"
      >
        {code}
      </p>
      <h1
        style={{ ["--d" as string]: "180ms" }}
        className="hero-in relative mt-4 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl"
      >
        {title}
      </h1>
      <p
        style={{ ["--d" as string]: "280ms" }}
        className="hero-in relative mt-4 max-w-md text-base leading-7 text-muted-foreground"
      >
        {description}
      </p>
      <div
        style={{ ["--d" as string]: "380ms" }}
        className="hero-in relative mt-9 flex flex-wrap items-center justify-center gap-3"
      >
        {actions}
      </div>
    </main>
  );
}

export const statusPrimaryButton =
  "btn-shine relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-7 text-sm font-bold text-[var(--highlight-foreground)] transition-transform hover:scale-[1.03] hover:bg-[var(--highlight-hover)]";

export const statusSecondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-full border border-border bg-card px-7 text-sm font-semibold text-foreground transition-colors hover:bg-muted";
