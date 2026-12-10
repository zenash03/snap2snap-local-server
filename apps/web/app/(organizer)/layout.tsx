"use client";

import { ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar/organizer-sidebar";
import { TopBar } from "@/components/topbar/topbar";
import { getToken, logoutAndRedirectToLogin, saveOrganizer } from "@/lib/auth";
import { fetchAuthMe } from "@/lib/auth-redirect";
import { ApiError } from "@/lib/api";
import { LoadingIndicator } from "@/components/loading-indicator";
import { DownloadQueuePanel } from "@/components/download-queue-panel";
import { DeleteQueuePanel } from "@/components/delete-queue-panel";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Dialogs and menus render into <body>, outside .organizer-shell; this class
  // gives them the organizer palette too (see globals.css).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("organizer-theme");
    return () => root.classList.remove("organizer-theme");
  }, []);

  useEffect(() => {
    let cancelled = false;

    const guard = async () => {
      setAllowed(false);
      setSessionError(null);

      if (!getToken()) {
        logoutAndRedirectToLogin();
        return;
      }

      try {
        const me = await fetchAuthMe();
        if (cancelled) return;
        saveOrganizer(me.organizer);
        if (me.needsOnboarding) {
          router.replace("/onboarding");
          return;
        }
        setAllowed(true);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          logoutAndRedirectToLogin();
          return;
        }
        setSessionError(
          "Could not verify your session. Check that the API is running, then refresh."
        );
      }
    };

    void guard();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (sessionError) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 text-sm text-muted-foreground">
        {sessionError}
      </div>
    );
  }

  if (!allowed) {
    return (
      <LoadingIndicator
        label="Checking your session…"
        className="min-h-dvh px-4"
      />
    );
  }

  return (
    <div className="organizer-shell min-h-dvh">
      <Sidebar />

      <div className="flex min-h-dvh flex-col pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:ml-[calc(17rem+2rem)] md:pb-4 md:pr-4 md:pt-4 xl:ml-[calc(18rem+2.5rem)] xl:pb-5 xl:pr-5 xl:pt-5">
        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-background/95 md:min-h-[calc(100dvh-2rem)] md:rounded-2xl md:border md:border-border/70 md:shadow-[0_10px_40px_-12px_rgba(16,16,16,0.10)] md:backdrop-blur-sm lg:rounded-3xl xl:min-h-[calc(100dvh-2.5rem)] dark:md:shadow-[0_10px_40px_-12px_rgba(0,0,0,0.45)]">
          <TopBar />
          <main className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:p-6 lg:p-8">
              {children}
            </div>
          </main>
        </div>
      </div>
      <DownloadQueuePanel />
      <DeleteQueuePanel />
    </div>
  );
}
