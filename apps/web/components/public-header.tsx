"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { RevealObserver } from "@/components/marketing/reveal-observer";

const navigation = [
  { label: "Home", href: "/" },
  // { label: "Pricing", href: "/pricing" },
  // { label: "Stories", href: "/stories" },
  // { label: "Guides", href: "/guides" },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const closeMobileMenu = () => setMobileOpen(false);

  // Close the mobile menu when the page changes (adjusting state during
  // render, as React recommends, instead of in an effect).
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <RevealObserver />
      <div className="relative mx-auto max-w-7xl">
        {/* Floating pill bar */}
        <div
          className={cn(
            "flex items-center gap-3 rounded-full border py-2 pl-3 pr-2 text-foreground backdrop-blur-xl transition-all duration-300 sm:pl-4",
            scrolled || mobileOpen
              ? "border-border bg-card/85 shadow-[0_24px_60px_-24px_rgba(109,74,174,0.35)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
              : "border-border/60 bg-card/40 shadow-none"
          )}
        >
          {/* Logo */}
          <Link
            href="/"
            onClick={closeMobileMenu}
            className="group flex min-w-0 flex-1 items-center gap-2.5 md:flex-none"
            aria-label="Snap2Snap home"
          >
            <img
              src="/snap2snap-logo.svg"
              alt="Snap2Snap logo"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-full border border-border shadow-sm transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"
            />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-base font-semibold tracking-[-0.03em] text-foreground">
                Snap2Snap
              </div>
              <div className="hidden truncate text-[10px] font-medium italic text-primary dark:text-[var(--highlight)] sm:block">
                Every snap, shared
              </div>
            </div>
          </Link>

          {/* Desktop navigation */}
          <nav
            aria-label="Public navigation"
            className="ml-auto hidden items-center gap-1 md:flex"
          >
            {navigation.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm transition-colors",
                    active
                      ? "bg-primary/10 font-semibold text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop actions */}
          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Log in
            </Link>
            <Link
              href="/login"
              className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--highlight)] px-5 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
            >
              Create event
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-muted md:hidden"
          >
            <span className="relative flex h-4 w-5 flex-col justify-between">
              <span
                className={cn(
                  "h-0.5 w-full rounded-full bg-current transition-transform duration-300",
                  mobileOpen && "translate-y-[7px] rotate-45"
                )}
              />
              <span
                className={cn(
                  "h-0.5 w-full rounded-full bg-current transition-opacity duration-300",
                  mobileOpen && "opacity-0"
                )}
              />
              <span
                className={cn(
                  "h-0.5 w-full rounded-full bg-current transition-transform duration-300",
                  mobileOpen && "-translate-y-[7px] -rotate-45"
                )}
              />
            </span>
          </button>
        </div>

        {/* Mobile menu */}
        <div
          className={cn(
            "absolute inset-x-0 top-full z-50 pt-2 md:hidden",
            !mobileOpen && "pointer-events-none"
          )}
          aria-hidden={!mobileOpen}
        >
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={mobileOpen ? 0 : -1}
            className={cn(
              "fixed inset-0 -z-10 bg-black/40 backdrop-blur-[3px] transition-opacity duration-200",
              mobileOpen ? "opacity-100" : "opacity-0"
            )}
            onClick={closeMobileMenu}
          />
          <div
            className={cn(
              "origin-top overflow-hidden rounded-[2rem] border border-border bg-card/95 p-3 text-card-foreground shadow-[0_30px_80px_-28px_rgba(109,74,174,0.4)] backdrop-blur-xl transition-[opacity,transform] duration-200 ease-out dark:shadow-[0_30px_80px_-28px_rgba(0,0,0,0.8)]",
              mobileOpen
                ? "translate-y-0 scale-100 opacity-100"
                : "-translate-y-2 scale-95 opacity-0"
            )}
          >
            <nav
              aria-label="Mobile public navigation"
              className="flex max-h-[min(60dvh,28rem)] flex-col gap-1 overflow-y-auto"
            >
              {navigation.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMobileMenu}
                    className={cn(
                      "flex min-h-12 items-center justify-between rounded-full px-5 text-sm transition",
                      active
                        ? "bg-primary/10 font-semibold text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span>{item.label}</span>
                    <span
                      className={
                        active
                          ? "text-primary dark:text-[var(--highlight)]"
                          : "text-muted-foreground/50"
                      }
                    >
                      →
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={closeMobileMenu}
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-border text-sm font-semibold text-foreground transition-colors hover:bg-muted"
              >
                Log in
              </Link>
              <Link
                href="/login"
                onClick={closeMobileMenu}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-[var(--highlight)] text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
              >
                Create event
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border px-2 pt-3">
              <span className="text-xs font-medium text-muted-foreground">Theme</span>
              <ThemeToggle className="h-8 rounded-full px-2.5" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}