"use client";

import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import Link from "next/link";
import { apiFetch, reportApiError, showErrorAlert } from "@/lib/api";
import { saveOrganizer, saveToken } from "@/lib/auth";
import { resolvePostAuthPath } from "@/lib/auth-redirect";

type AuthResponse = {
  token: string;
  organizer: { id: string; email: string; onboardingCompleted?: boolean };
  needsOnboarding?: boolean;
};

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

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
    <div className="min-h-screen flex bg-background">
      {/* Left brand panel on desktop */}
      <div className="hidden md:flex flex-1 flex-col justify-center px-12 bg-muted border-r">
        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Event Photo Organizer
          </h1>
          <p className="text-sm text-muted-foreground">
            Collect all your guests&apos; photos and videos in one place. Create events, share a link or QR, and download everything from your dashboard.
          </p>
        </div>
      </div>

      {/* Right auth card */}
      <div className="flex flex-1 items-center justify-center px-4 py-8 md:px-8">
        <Card aria-busy={loading} className="relative w-full max-w-sm overflow-visible border shadow-sm">
          {loading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-card/85 backdrop-blur-[2px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Signing in…</p>
            </div>
          )}

          <CardHeader className="space-y-2">
            <CardTitle className="text-xl text-foreground">Sign in</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Use Google or your email to access the dashboard.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Google button block */}
            <div
              className="relative z-10 flex w-full justify-center overflow-visible"
              aria-hidden={loading}
            >
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                use_fedcm_for_button
                text="signin_with"
                shape="rectangular"
                size="large"
                width="320"
                containerProps={{
                  className: "flex w-full justify-center overflow-visible",
                  style: { height: 44, overflow: "visible" },
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-muted" />
              <span className="text-xs text-muted-foreground">Or continue with email</span>
              <div className="h-px flex-1 bg-muted" />
            </div>

            {/* Email login form */}
            <form className="space-y-3" onSubmit={handleEmailLogin}>
              <div className="space-y-1">
                <label htmlFor="email" className="text-xs font-medium text-foreground">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  disabled={loading}
                  placeholder="Enter your email"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="password" className="text-xs font-medium text-foreground">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  disabled={loading}
                  placeholder="Enter your password"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                />
              </div>
              <Button type="submit" className="w-full" size="sm" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Signing in…
                  </>
                ) : (
                  "Sign in with email"
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex justify-between text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} Event Photo</span>
            <Link href="/" className="hover:underline">
              Back to site
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
