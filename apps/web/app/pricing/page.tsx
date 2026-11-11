import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { FaqSplit } from "@/components/marketing/faq-split";
import { cn } from "@/lib/utils";

type Plan = {
  name: string;
  price: string;
  billingNote: string;
  description: string;
  featured?: boolean;
  features: string[];
};

const plans: Plan[] = [
  {
    name: "Free",
    price: "$0",
    billingNote: "No card required",
    description: "A simple way to try shared event galleries.",
    features: [
      "Up to 100 media items",
      "Guest photo and video uploads",
      "Basic event gallery",
      "QR code and private link",
      "Individual downloads",
    ],
  },
  {
    name: "Premium",
    price: "$30",
    billingNote: "One-time fee",
    description: "More control for weddings, parties, and important events.",
    features: [
      "Up to 1,000 media items",
      "Everything in Free",
      "Content moderation",
      "Password-protected gallery",
      "Custom cover and theme",
      "ZIP download",
      "Guest likes",
    ],
  },
  {
    name: "Pro",
    price: "$50",
    billingNote: "One-time fee",
    description: "The complete experience for larger and more interactive events.",
    featured: true,
    features: [
      "Up to 5,000 media items",
      "Everything in Premium",
      "POV disposable-camera mode",
      "Per-guest upload limits",
      "Scheduled gallery reveal",
      "Advanced event customization",
      "Priority access to new features",
    ],
  },
];

const faqs = [
  {
    question: "Is this a monthly subscription?",
    answer:
      "No. Premium and Pro are one-time payments for a single event. There are no monthly subscription charges.",
  },
  {
    question: "Can I use the Free plan for a real event?",
    answer:
      "Yes. The Free plan includes the core gallery and guest upload experience with a smaller media limit.",
  },
  {
    question: "What is the difference between Premium and Pro?",
    answer:
      "Premium adds moderation, password protection, customization, likes, and a larger media limit. Pro adds POV mode, per-guest limits, and scheduled gallery reveals.",
  },
  {
    question: "Do guests have to pay?",
    answer:
      "No. Guests can access the shared event page and upload without creating an account or paying.",
  },
  {
    question: "When do paid features become active?",
    answer:
      "Paid features become active after Whop confirms the payment through the secure payment webhook.",
  },
];

export default function PricingPage() {
  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        {/* ─── HERO ─── */}
        <section
          aria-labelledby="pricing-title"
          className="mx-auto max-w-4xl px-5 pb-12 pt-14 text-center sm:px-8 sm:pt-20"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-white/85 sm:text-[11px]">
            <span aria-hidden="true" className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--highlight)] opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--highlight)]" />
            </span>
            One-time pricing, no subscription
          </div>

          <h1
            id="pricing-title"
            className="text-[clamp(2.75rem,6.2vw,4.5rem)] font-semibold leading-[0.97] tracking-[-0.065em] text-white"
          >
            Pay once for your event.
            <span className="mt-1 block font-normal italic tracking-[-0.055em] text-[var(--highlight)]">
              Keep every moment.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
            Start free, and upgrade only for the events that need more room or
            more control.
          </p>

          <p className="mx-auto mt-6 inline-flex max-w-xl items-start gap-2 text-left text-sm leading-6 text-white/75">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-[var(--highlight)]"
            />
            <span>
              <span className="font-semibold text-white">Money-back guarantee.</span>{" "}
              If you end up not using it for your event, you&apos;ll get your
              money back under our fair refund policy.
            </span>
          </p>
        </section>

        {/* ─── PLANS ─── */}
        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 lg:pb-32">
          <div className="grid gap-5 lg:grid-cols-3 lg:items-stretch">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "relative flex flex-col rounded-[2rem] border p-7 sm:p-8",
                  plan.featured
                    ? "border-white/10 bg-brand-surface text-white"
                    : "border-border bg-card text-card-foreground"
                )}
              >
                {plan.featured && (
                  <div className="absolute right-7 top-0 -translate-y-1/2 rounded-full bg-[var(--highlight)] px-3 py-1 text-[11px] font-bold text-[var(--highlight-foreground)]">
                    Most popular
                  </div>
                )}

                <h2 className="text-lg font-semibold tracking-[-0.02em]">
                  {plan.name}
                </h2>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-6xl font-semibold leading-none tracking-[-0.06em]">
                    {plan.price}
                  </span>
                </div>
                <div
                  className={cn(
                    "mt-2 text-xs",
                    plan.featured ? "text-white/60" : "text-muted-foreground"
                  )}
                >
                  {plan.billingNote}
                </div>

                <p
                  className={cn(
                    "mt-5 min-h-12 text-sm leading-6",
                    plan.featured ? "text-white/75" : "text-muted-foreground"
                  )}
                >
                  {plan.description}
                </p>

                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          plan.featured
                            ? "text-[var(--highlight)]"
                            : "text-primary dark:text-[var(--highlight)]"
                        )}
                      />
                      <span className={plan.featured ? "text-white/85" : "text-foreground/85"}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/dashboard"
                  className={cn(
                    "group mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition-colors",
                    plan.featured
                      ? "bg-[var(--highlight)] text-[var(--highlight-foreground)] hover:bg-[var(--highlight-hover)]"
                      : "border border-border bg-background text-foreground hover:bg-muted"
                  )}
                >
                  {plan.name === "Free" ? "Start free" : `Choose ${plan.name}`}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* ─── FAQ ─── */}
        <FaqSplit
          heading="Frequently asked questions"
          note="Still have a question about pricing? Reach out through the chat bubble in the corner."
          faqs={faqs}
        />

        {/* ─── CTA BANNER ─── */}
        <section
          className="bg-brand-surface px-6 py-20 text-white sm:px-12 sm:py-28 lg:px-24"
          aria-label="Create your event"
        >
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-[clamp(2rem,5vw+0.5rem,4.5rem)] font-black leading-[0.95] tracking-[-0.04em] text-white">
              Your next event deserves{" "}
              <span className="text-[var(--highlight)]">every perspective.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-[var(--brand-surface-muted)]">
              Create your gallery, share the QR code, and let the memories come
              to you.
            </p>
            <div className="mt-10 flex justify-center">
              <Link
                href="/dashboard"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--highlight)] px-8 text-sm font-bold text-[var(--highlight-foreground)] shadow-lg transition-transform hover:scale-105 hover:bg-[var(--highlight-hover)]"
              >
                Create your event
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform group-hover:translate-x-1"
                />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}