"use client";

import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import {
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Images,
  Loader2,
  MonitorPlay,
  QrCode,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, reportApiError, showErrorAlert } from "@/lib/api";
import { saveOrganizer, saveToken } from "@/lib/auth";
import { resolvePostAuthPath } from "@/lib/auth-redirect";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

type AuthResponse = {
  token: string;
  organizer: { id: string; email: string; onboardingCompleted?: boolean };
  needsOnboarding?: boolean;
};

/* ─────────────────────────────────────────────
   Slideshow content — two card types:
   "gallery"  = a photo from a past client event
   "feature"  = a Snap2Snap feature
   Replace the gallery `src` values with real
   client event photos.
   ───────────────────────────────────────────── */
type Slide =
  | { kind: "gallery"; src: string; caption: string }
  | { kind: "feature"; icon: LucideIcon; title: string; text: string };

const slides: Slide[] = [
  {
    kind: "gallery",
    src: "/images/Create your event.webp",
    caption: "Every guest's photos, in one album.",
  },
  {
    kind: "feature",
    icon: QrCode,
    title: "Scan, upload, done",
    text: "Guests scan your QR code and upload from their phone. No app, no sign-up.",
  },
  {
    kind: "gallery",
    src: "/images/Display it all on a live slideshow.webp",
    caption: "Annual gathering, 860 moments shared.",
  },
  {
    kind: "feature",
    icon: MonitorPlay,
    title: "Live slideshow",
    text: "Show every upload on a screen the moment it arrives.",
  },
  {
    kind: "gallery",
    src: "/images/share with your guest.webp",
    caption: "A birthday told by everyone who was there.",
  },
  {
    kind: "feature",
    icon: Images,
    title: "Original quality",
    text: "Download the whole album exactly as it was shot.",
  },
];

const SLIDE_MS = 5000;

function SlideView({ slide }: { slide: Slide }) {
  if (slide.kind === "gallery") {
    return (
      <>
        <img
          src={slide.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-6 pb-8 pt-24 text-center">
          <p className="text-xl font-semibold leading-snug tracking-[-0.03em] text-white sm:text-2xl">
            {slide.caption}
          </p>
        </div>
      </>
    );
  }

  const Icon = slide.icon;
  return (
    <div className="absolute inset-0 flex flex-col justify-between bg-[var(--highlight)] p-8 text-[var(--highlight-foreground)]">
      <span className="flex size-12 items-center justify-center rounded-full bg-[var(--highlight-foreground)]/10">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <div>
        <h3 className="text-3xl font-semibold leading-tight tracking-[-0.05em]">
          {slide.title}
        </h3>
        <p className="mt-3 max-w-xs text-sm leading-6 opacity-80">{slide.text}</p>
      </div>
    </div>
  );
}

function Slideshow() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % slides.length),
      SLIDE_MS
    );
    return () => window.clearInterval(timer);
  }, [paused, index]);

  return (
    <div
      className="flex flex-1 flex-col"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-2xl bg-muted">
        {slides.map((slide, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 transition-opacity duration-700 ease-out",
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
            <SlideView slide={slide} />
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-center gap-2" role="tablist" aria-label="Slides">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Show slide ${i + 1}`}
            onClick={() => setIndex(i)}
            className={cn(
              "h-1 rounded-full transition-all duration-300",
              i === index
                ? "w-10 bg-foreground"
                : "w-5 bg-foreground/20 hover:bg-foreground/40"
            )}
          />
        ))}
      </div>
    </div>
  );
}

const inputClass =
  "h-14 w-full rounded-2xl border border-border bg-background px-5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-50";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const completeLogin = async (data: AuthResponse) => {
    saveToken(data.token);
    saveOrganizer(data.organizer);
    const path = await resolvePostAuthPath(data);
    router.push(path);
  };

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    const idToken = credentialResponse.credential;
    if (!idToken) {
      showErrorAlert("Google sign-in did not return a credential.");
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch<AuthResponse>("/auth/google", {
        method: "POST",
        body: JSON.stringify({ idToken }),
      });
      await completeLogin(data);
    } catch (err) {
      setLoading(false);
      reportApiError(err, "Google sign-in failed", { showAuthFailureDetail: true });
    }
  };

  const handleGoogleError = () => {
    setLoading(false);
    showErrorAlert("Google sign-in was cancelled or failed.");
  };

  const handleEmailLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");

    setLoading(true);
    try {
      const data = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await completeLogin(data);
    } catch (err) {
      setLoading(false);
      reportApiError(err, "Login failed", { showAuthFailureDetail: true });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-border bg-card text-card-foreground shadow-[0_30px_80px_-30px_rgba(109,74,174,0.35)] lg:min-h-[640px] lg:grid-cols-2 dark:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
        {/* ── Left: slideshow (desktop only) ── */}
        <aside className="hidden flex-col bg-muted/60 p-5 lg:flex">
          <div className="mb-5 flex items-center justify-between">
            <Link href="/" aria-label="Snap2Snap home" className="flex items-center gap-2.5">
              <img
                src="/snap2snap-logo.svg"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded-full border border-border"
              />
              <span className="text-base font-semibold tracking-[-0.03em]">Snap2Snap</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition-colors hover:bg-background"
            >
              Back to website
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>

          <Slideshow />
        </aside>

        {/* ── Right: sign in ── */}
        <main className="flex flex-col p-6 sm:p-10">
          {/* Top bar: logo on mobile, theme toggle always */}
          <div className="mb-8 flex items-center justify-between">
            <Link
              href="/"
              aria-label="Snap2Snap home"
              className="flex items-center gap-2.5 lg:invisible"
            >
              <img
                src="/snap2snap-logo.svg"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded-full border border-border"
              />
              <span className="text-base font-semibold tracking-[-0.03em]">Snap2Snap</span>
            </Link>
            <ThemeToggle className="h-8 rounded-full px-2.5" />
          </div>

          <div aria-busy={loading} className="relative flex flex-1 flex-col justify-center">
            {loading && (
              <div className="absolute -inset-3 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-card/85 backdrop-blur-[2px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Signing in…</p>
              </div>
            )}

            <h1 className="text-4xl font-semibold tracking-[-0.055em] sm:text-[2.75rem]">
              Welcome back
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in to manage your events and albums.
            </p>

            <form className="mt-8 space-y-4" onSubmit={handleEmailLogin}>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                disabled={loading}
                placeholder="Email"
                aria-label="Email"
                className={inputClass}
              />

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  disabled={loading}
                  placeholder="Enter your password"
                  aria-label="Password"
                  className={cn(inputClass, "pr-12")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="size-5" />
                  ) : (
                    <Eye aria-hidden="true" className="size-5" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-14 w-full items-center justify-center rounded-2xl bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Sign in
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">Or sign in with</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <div
              className="relative z-10 flex w-full justify-center overflow-visible"
              aria-hidden={loading}
            >
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                text="signin_with"
                shape="rectangular"
                size="large"
                width="360"
                containerProps={{
                  className: "flex w-full justify-center overflow-visible",
                  style: { height: 44, overflow: "visible" },
                }}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}