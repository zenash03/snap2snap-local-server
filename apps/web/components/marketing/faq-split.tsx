"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type Faq = { question: string; answer: string };

const FAQ_CSS = `
  @keyframes faq-bubble { 0% { opacity: 0; transform: translateY(10px) scale(.85); } 100% { opacity: 1; transform: none; } }
  @keyframes faq-dot { 0%, 100% { opacity: .35; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-2px); } }
  @keyframes faq-loop { 0%, 6% { opacity: 0; transform: translateY(10px) scale(.85); } 12%, 88% { opacity: 1; transform: none; } 96%, 100% { opacity: 0; } }
  @keyframes faq-typing { 0%, 14% { opacity: 0; } 18%, 36% { opacity: 1; } 40%, 100% { opacity: 0; } }
  @keyframes faq-reply { 0%, 38% { opacity: 0; transform: translateY(10px) scale(.85); } 46%, 88% { opacity: 1; transform: none; } 96%, 100% { opacity: 0; } }
  @keyframes faq-answer { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
  @keyframes faq-mark { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-12deg); } 40% { transform: rotate(10deg); } 60% { transform: rotate(-4deg); } 80% { transform: rotate(0); } }

  @media (prefers-reduced-motion: no-preference) {
    .faq-q     { animation: faq-loop 7s cubic-bezier(.22,.9,.3,1) infinite both; }
    .faq-typing{ animation: faq-typing 7s ease infinite both; }
    .faq-a     { animation: faq-reply 7s cubic-bezier(.22,.9,.3,1) infinite both; }
    .faq-dot   { animation: faq-dot 1s ease-in-out infinite; }
    .faq-open-answer { animation: faq-answer .4s cubic-bezier(.22,.9,.3,1) both; }
    .faq-mark  { display: inline-block; transform-origin: 50% 85%; animation: faq-mark 3.2s ease-in-out infinite; }
  }
  @media (prefers-reduced-motion: reduce) {
    .faq-typing { display: none; }
  }
`;

/** A tiny looping chat: a guest asks, the team types, an answer pops in. */
function ChatIllustration() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-[0_24px_50px_-30px_rgba(100,42,238,0.55)]"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-brand-purple/25 blur-2xl" />
      <div className="relative flex items-center gap-2.5 border-b border-border pb-3">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-purple text-white">
          <MessageCircle className="size-4" />
        </span>
        <span className="text-sm font-bold">Snap2Snap team</span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
            <span className="relative size-2 rounded-full bg-emerald-400" />
          </span>
          Here to help
        </span>
      </div>
      <div className="relative mt-4 flex min-h-[5.5rem] flex-col gap-2">
        <span className="faq-q max-w-[85%] self-end rounded-2xl rounded-br-md bg-brand-purple px-3.5 py-2 text-sm font-medium text-white">
          Do my guests need an app?
        </span>
        {/* typing dots and the answer share one spot */}
        <div className="grid items-start justify-items-start">
          <span className="faq-typing col-start-1 row-start-1 flex w-fit gap-1 rounded-2xl rounded-bl-md bg-muted px-3 py-2.5">
            {[0, 1, 2].map((d) => (
              <span key={d} className="faq-dot size-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 0.15}s` }} />
            ))}
          </span>
          <span className="faq-a col-start-1 row-start-1 max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--highlight)] px-3.5 py-2 text-sm font-semibold text-[var(--highlight-foreground)]">
            Nope! They just scan the QR code 📱
          </span>
        </div>
      </div>
    </div>
  );
}

export function FaqSplit({
  heading,
  note,
  faqs,
}: {
  heading: string;
  note?: string;
  faqs: Faq[];
}) {
  // First question starts open so the section never looks empty.
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  // "Questions?" → animate the trailing question mark.
  const endsWithMark = heading.endsWith("?");
  const headingText = endsWithMark ? heading.slice(0, -1) : heading;

  return (
    <section className="landing-reveal relative mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
      <style>{FAQ_CSS}</style>
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-24 size-96 rounded-full bg-brand-purple/15 blur-[110px]" />

      <div className="relative grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-purple/25 bg-brand-purple/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-purple dark:border-[var(--highlight)]/30 dark:bg-[var(--highlight)]/10 dark:text-[var(--highlight)]">
            <span className="size-1.5 rounded-full bg-current" />
            FAQ
          </p>
          <h2 className="text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {headingText}
            {endsWithMark && <span className="faq-mark text-brand-purple dark:text-[var(--highlight)]">?</span>}
          </h2>
          {note && <p className="mt-5 text-base leading-7 text-muted-foreground">{note}</p>}

          <ChatIllustration />

          <Link
            href="/dashboard"
            className="btn-shine group relative mt-7 inline-flex items-center gap-2 overflow-hidden rounded-full bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)] dark:bg-[var(--highlight)] dark:text-[var(--highlight-foreground)] dark:hover:bg-[var(--highlight-hover)]"
          >
            I&apos;m ready to start
            <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <ol className="space-y-3">
          {faqs.map((faq, index) => {
            const open = openIndex === index;
            const panelId = `${baseId}-panel-${index}`;
            const buttonId = `${baseId}-button-${index}`;

            return (
              <li
                key={faq.question}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow,transform] duration-300 motion-reduce:transition-none",
                  open
                    ? "border-brand-purple/40 shadow-[0_20px_45px_-28px_rgba(100,42,238,0.6)] dark:border-[var(--highlight)]/35"
                    : "border-border hover:-translate-y-0.5 hover:border-brand-purple/30 dark:hover:border-white/20"
                )}
              >
                {/* accent bar on the open question */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 w-1 origin-top bg-gradient-to-b from-brand-purple to-[var(--highlight)] transition-transform duration-500 motion-reduce:transition-none",
                    open ? "scale-y-100" : "scale-y-0"
                  )}
                />
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    onClick={() => setOpenIndex(open ? null : index)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "font-heading text-sm font-bold tabular-nums transition-colors",
                        open ? "text-brand-purple dark:text-[var(--highlight)]" : "text-muted-foreground/60"
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 font-sans text-sm font-bold text-foreground sm:text-base">{faq.question}</span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 motion-reduce:transition-none",
                        open
                          ? "rotate-45 border-transparent bg-brand-purple text-white dark:bg-[var(--highlight)] dark:text-[var(--highlight-foreground)]"
                          : "border-border text-muted-foreground group-hover:border-brand-purple/40 group-hover:text-foreground"
                      )}
                    >
                      <Plus className="size-4" />
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none",
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  )}
                >
                  <div className="overflow-hidden">
                    <p
                      key={open ? "open" : "closed"}
                      className={cn(
                        "pb-5 pl-[3.25rem] pr-6 text-sm leading-6 text-muted-foreground sm:pl-[3.5rem] sm:text-[15px] sm:leading-7",
                        open && "faq-open-answer"
                      )}
                    >
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
