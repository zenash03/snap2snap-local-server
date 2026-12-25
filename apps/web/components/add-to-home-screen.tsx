"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const subscribeNever = () => () => {};

function platform(): "installed" | "ios" | "other" {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}

/**
 * "Save album to home screen": Android/Chrome uses the browser's install
 * prompt; iPhone shows the two Safari steps. Hidden once installed, or where
 * the browser offers neither.
 */
export function AddToHomeScreen({ light, eventName }: { light: boolean; eventName: string }) {
  const kind = useSyncExternalStore(subscribeNever, platform, () => "installed" as const);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [iosHelpOpen, setIosHelpOpen] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setDone(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (kind === "installed" || done) return null;
  if (kind === "other" && !promptEvent) return null;

  const onClick = async () => {
    if (promptEvent) {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      setPromptEvent(null);
      if (outcome === "accepted") setDone(true);
      return;
    }
    setIosHelpOpen((open) => !open);
  };

  return (
    <div
      className={cn(
        "mt-4 rounded-3xl border p-4",
        light ? "border-black/10 bg-white/70" : "border-white/10 bg-white/[0.06]"
      )}
    >
      <button type="button" onClick={() => void onClick()} className="flex w-full items-center gap-3 text-left">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--highlight)] text-[var(--highlight-foreground)]">
          <Smartphone className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Save album to home screen</span>
          <span className={cn("block text-xs", light ? "text-black/55" : "text-white/60")}>
            Come back to {eventName}&apos;s photos in one tap.
          </span>
        </span>
        <span aria-hidden="true" className="text-lg opacity-60">
          {iosHelpOpen ? "−" : "+"}
        </span>
      </button>
      {iosHelpOpen && (
        <ol className={cn("mt-3 space-y-1.5 pl-14 text-sm", light ? "text-black/75" : "text-white/80")}>
          <li>
            1. Tap <strong>Share</strong> <span aria-hidden="true">(the square with an arrow)</span> in Safari.
          </li>
          <li>
            2. Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
          </li>
        </ol>
      )}
    </div>
  );
}
