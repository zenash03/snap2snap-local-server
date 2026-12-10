import Link from "next/link";
import { ArrowRight } from "lucide-react";

type FooterLink = {
  label: string;
  href: string;
};

type FooterGroup = {
  title: string;
  links: FooterLink[];
};

const footerGroups: FooterGroup[] = [
  {
    title: "Product",
    links: [
      { label: "Home", href: "/" },
      { label: "Pricing", href: "/pricing" },
      { label: "Help Center", href: "/help" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Host stories", href: "/stories" },
      { label: "Guides", href: "/guides" },
      { label: "Use cases", href: "/for" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Switch to Snap2Snap", href: "/switch" },
      { label: "Digital wedding guestbook", href: "/digital-wedding-guestbook" },
      { label: "QR code for wedding pictures", href: "/qr-code-for-wedding-pictures" },
      { label: "QR code for photo sharing", href: "/qr-code-for-photo-sharing" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Use", href: "/terms-of-use" },
      { label: "Data Processing Agreement", href: "/data-processing-agreement" },
      { label: "Security", href: "/security" },
      { label: "Fair Usage Policy", href: "/fair-usage-policy" },
      { label: "Fair Refund Policy", href: "/fair-refund-policy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-border bg-background px-4 pt-16 text-foreground sm:px-6 lg:px-8">
      <div className="relative z-10 mx-auto max-w-7xl">
        {/* CTA card */}
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card px-6 py-10 sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-primary/25 blur-2xl sm:size-56 dark:bg-brand-purple/45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 right-24 hidden size-28 rounded-full border border-primary/40 sm:block dark:border-[var(--highlight)]/45"
          />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-3xl font-semibold leading-[1] tracking-[-0.05em] text-foreground sm:text-4xl">
                Ready to collect every snap?
                <span className="mt-1 block font-normal italic text-primary dark:text-[var(--highlight)]">
                  Set up in two minutes.
                </span>
              </h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                Free to start. No guest app, no sign-up for your guests.
              </p>
            </div>

            <Link
              href="/login"
              className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--highlight)] px-7 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
            >
              Create your event
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>

        {/* Links */}
        <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-[1.5fr_repeat(5,1fr)]">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="Snap2Snap home">
              <img
                src="/snap2snap-logo.svg"
                alt="Snap2Snap logo"
                width={40}
                height={40}
                className="h-10 w-10 rounded-full border border-border transition-transform duration-300 group-hover:-rotate-6"
              />
              <span className="text-base font-semibold tracking-[-0.03em] text-foreground">
                Snap2Snap
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">
              <span className="italic text-primary dark:text-[var(--highlight)]">
                Every snap, shared.
              </span>{" "}
              Collect photos and videos from your guests with one link.
            </p>
          </div>

          {footerGroups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground/80">
                {group.title}
              </div>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary dark:hover:text-[var(--highlight)]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Snap2Snap. All rights reserved.</span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary dark:bg-[var(--highlight)]" />
            Made for every celebration
          </span>
        </div>
      </div>

      {/* Giant faded wordmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none mt-6 select-none text-center text-[clamp(4rem,19vw,16rem)] font-semibold leading-[0.8] tracking-[-0.07em] text-foreground/[0.05] [margin-bottom:-0.12em]"
      >
        Snap2Snap
      </div>
    </footer>
  );
}