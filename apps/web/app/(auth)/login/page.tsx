"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoginPagePatternBackground } from "@/components/login-brand-panel";
import { LoginSlideshow } from "@/components/login-slideshow";
import { apiFetch, reportApiError, showErrorAlert } from "@/lib/api";
import { saveOrganizer, saveToken } from "@/lib/auth";
import { resolvePostAuthPath } from "@/lib/auth-redirect";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const GOOGLE_BUTTON_MAX_WIDTH = 400;

const loginInputClass =
  "h-12 w-full min-w-0 rounded-2xl border border-border bg-background px-4 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-50";

function useSlotWidth(slotRef: React.RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;

    const measure = (raw: number) => {
      if (raw < 40) return;
      const next = Math.min(GOOGLE_BUTTON_MAX_WIDTH, Math.max(200, Math.floor(raw)));
      setWidth((current) => {
        if (current == null || Math.abs(current - next) >= 8) return next;
        return current;
      });
    };

    measure(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) measure(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [slotRef]);

  return width;
}

type AuthResponse = {
  token: string;
  organizer: { id: string; email: string; onboardingCompleted?: boolean };
  needsOnboarding?: boolean;
};

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const googleSlotRef = useRef<HTMLDivElement>(null);
  const googleButtonWidth = useSlotWidth(googleSlotRef);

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
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      <LoginPagePatternBackground />

      <div className="relative z-10 flex min-h-dvh w-full items-center justify-center px-3 py-6 sm:px-6 sm:py-8">
        <div className="grid w-full min-w-0 max-w-5xl overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-[0_30px_80px_-30px_rgba(15,23,42,0.25)] sm:rounded-[2rem] lg:min-h-[640px] lg:grid-cols-2 dark:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)]">
          <aside className="hidden flex-col bg-card p-5 text-card-foreground lg:flex">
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

            <LoginSlideshow />
          </aside>

          <main className="flex min-w-0 w-full flex-col bg-[color-mix(in_srgb,var(--brand-purple-soft)_42%,var(--card))] p-4 sm:p-6 lg:border-l lg:border-border/50 lg:p-10 dark:bg-[color-mix(in_srgb,var(--brand-purple)_22%,var(--card))]">
            <div className="mb-6 flex min-w-0 items-center justify-between gap-3 sm:mb-8">
              <Link
                href="/"
                aria-label="Snap2Snap home"
                className="flex min-w-0 items-center gap-2.5 lg:invisible"
              >
                <img
                  src="/snap2snap-logo.svg"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-full border border-border"
                />
                <span className="truncate text-base font-semibold tracking-[-0.03em]">
                  Snap2Snap
                </span>
              </Link>
              <ThemeToggle className="h-8 shrink-0 rounded-full px-2.5" />
            </div>

            <div
              aria-busy={loading}
              className="relative flex min-w-0 flex-1 flex-col justify-center"
            >
              {loading && (
                <div className="absolute -inset-2 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-card/90 backdrop-blur-[2px] sm:-inset-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                  <p className="text-sm text-muted-foreground">Signing in…</p>
                </div>
              )}

              <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl lg:text-[2.75rem]">
                Welcome back
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Sign in to manage your events and albums.
              </p>

              <form className="mt-6 min-w-0 space-y-3" onSubmit={handleEmailLogin}>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  disabled={loading}
                  placeholder="Email"
                  aria-label="Email"
                  className={loginInputClass}
                />
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    placeholder="Enter your password"
                    aria-label="Password"
                    className={cn(loginInputClass, "pr-12")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden className="size-5" />
                    ) : (
                      <Eye aria-hidden className="size-5" />
                    )}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                      Signing in…
                    </>
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>

              <div className="my-5 flex min-w-0 items-center gap-3">
                <div className="h-px min-w-0 flex-1 bg-border" />
                <span className="shrink-0 text-xs text-muted-foreground">Or sign in with</span>
                <div className="h-px min-w-0 flex-1 bg-border" />
              </div>

              <div
                ref={googleSlotRef}
                className="relative z-10 flex min-h-10 w-full min-w-0 max-w-full justify-center overflow-hidden"
                aria-hidden={loading}
              >
                {googleButtonWidth != null && (
                  <GoogleLogin
                    key={googleButtonWidth}
                    onSuccess={handleGoogleSuccess}
                    onError={handleGoogleError}
                    text="signin_with"
                    shape="rectangular"
                    size="large"
                    width={googleButtonWidth}
                    containerProps={{
                      className: "flex max-w-full justify-center overflow-hidden",
                      style: {
                        height: 40,
                        width: googleButtonWidth,
                        maxWidth: "100%",
                        overflow: "hidden",
                      },
                    }}
                  />
                )}
              </div>

              <p className="mt-5 text-xs text-muted-foreground sm:mt-6">
                © {new Date().getFullYear()} Snap2Snap ·{" "}
                <Link href="/" className="hover:underline">
                  Back to site
                </Link>
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}