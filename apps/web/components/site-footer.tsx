import Link from "next/link";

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
      { label: "Switch to Event Photo", href: "/switch" },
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
    <footer className="relative border-t border-border bg-background/70 px-4 py-16 sm:px-6 lg:px-8 overflow-hidden">
      {/* Playful Floating SVG Stickers/Stickers */}
      <div className="absolute right-[5%] top-[10%] hidden lg:flex items-center justify-center h-16 w-16 rounded-full bg-[var(--brand-lime)] text-[var(--brand-black-2)] shadow-md border-2 border-[var(--brand-black-1)] -rotate-12 select-none pointer-events-none hover:rotate-0 transition-transform duration-300 font-black text-sm uppercase tracking-wider">
        Snap!
      </div>

      <div className="absolute left-[3%] bottom-[12%] hidden md:flex items-center justify-center h-14 w-14 rounded-2xl bg-primary text-primary-foreground shadow-md border-2 border-white/20 rotate-6 select-none pointer-events-none hover:scale-110 transition-transform duration-300">
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
      </div>

      <div className="absolute right-[15%] bottom-[15%] hidden lg:flex items-center justify-center h-12 w-12 rounded-full bg-[var(--brand-lime)] text-[var(--brand-black-2)] shadow-sm border-2 border-[var(--brand-black-1)] -rotate-6 select-none pointer-events-none hover:rotate-6 transition-transform duration-300">
        <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
          <path d="M12 .587l3.668 7.431 8.2 1.192-5.934 5.787 1.4 8.168L12 18.896l-7.334 3.857 1.4-8.168L.132 9.21l8.2-1.192z"/>
        </svg>
      </div>

      <div className="mx-auto max-w-7xl relative z-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-1">
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-surface text-xl text-brand-surface-foreground">
                e
              </div>
              <div className="text-base font-bold tracking-tight text-foreground">
                Event Photo
              </div>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">
              Every moment, together. Collect photos and videos from your
              guests with one link.
            </p>
          </div>

          {footerGroups.map((group) => (
            <div key={group.title}>
              <div className="text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground/80">
                {group.title}
              </div>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Event Photo</span>
          <span>Made for the moments you don&apos;t want to miss.</span>
        </div>
      </div>
    </footer>
  );
}