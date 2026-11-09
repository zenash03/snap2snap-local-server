"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Link2, Share2 } from "lucide-react";
import {
  canUseNativeShare,
  gmailShareUrl,
  INSTAGRAM_WEB_URL,
  whatsAppShareUrl,
  xShareUrl,
} from "@/lib/share-links";

function Mark({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`flex size-12 items-center justify-center rounded-full ${className}`}>
      {children}
    </span>
  );
}

function Action({
  label,
  href,
  onClick,
  children,
}: {
  label: string;
  href?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const className = "flex w-full flex-col items-center gap-1.5 text-[11px] font-medium text-muted-foreground";
  if (href) {
    return (
      <a className={className} href={href} target="_blank" rel="noreferrer" aria-label={label}>
        {children}
        <span>{label}</span>
      </a>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick} aria-label={label}>
      {children}
      <span>{label}</span>
    </button>
  );
}

export function ShareSheet({
  title,
  url,
  message,
  onMessageChange,
  extra,
}: {
  title: string;
  url: string;
  message: string;
  onMessageChange?: (value: string) => void;
  extra?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const native = useMemo(
    () => canUseNativeShare(typeof navigator === "undefined" ? undefined : navigator),
    []
  );

  const copyAnnouncement = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const nativeShare = async () => {
    if (!native) {
      await copyAnnouncement();
      return;
    }
    try {
      await navigator.share({ title, text: message, url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copyAnnouncement();
    }
  };

  const openInstagram = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
    window.open(INSTAGRAM_WEB_URL, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="break-all text-xs text-muted-foreground">{url}</p>
      </div>
      <textarea
        className="min-h-36 w-full rounded-xl border bg-background px-3 py-2 text-sm"
        value={message}
        readOnly={!onMessageChange}
        onChange={(event) => onMessageChange?.(event.target.value)}
      />
      <div className="grid grid-cols-5 justify-items-center gap-2">
        <Action label={copied ? "Copied" : "Copy"} onClick={() => void copyAnnouncement()}>
          <Mark className="border bg-background text-foreground">
            <Link2 className="size-5" />
          </Mark>
        </Action>
        <Action label="WhatsApp" href={whatsAppShareUrl(message)}>
          <Mark className="bg-[#25D366] text-white">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.4a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 14.15c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.12.1-1.81-.11-.41-.13-.95-.31-1.64-.61-2.88-1.25-4.76-4.15-4.9-4.34-.14-.2-1.16-1.54-1.16-2.94 0-1.4.73-2.09 1-2.37.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.14.31-.28.48-.14.17-.3.37-.42.5-.14.14-.28.29-.12.56.16.27.7 1.16 1.5 1.88 1.03.92 1.9 1.2 2.17 1.34.27.13.43.11.59-.07.16-.17.68-.79.86-1.06.18-.27.36-.23.6-.14.24.1 1.53.72 1.79.85.26.13.44.2.5.31.07.11.07.64-.17 1.32Z"
              />
            </svg>
          </Mark>
        </Action>
        <Action label="Gmail" href={gmailShareUrl(title, message)}>
          <Mark className="border bg-white">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <path fill="#EA4335" d="M3 6.5 12 13l9-6.5V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5Z" />
              <path fill="#FBBC05" d="M3 6.5 12 13V5L5.2 5A2 2 0 0 0 3 6.5Z" />
              <path fill="#34A853" d="m12 13 9-6.5A2 2 0 0 0 18.8 5L12 5v8Z" />
              <path fill="#4285F4" d="M3 6.5V18a2 2 0 0 0 .4 1.2L12 13 3 6.5Z" />
              <path fill="#C5221F" d="M21 6.5 12 13l8.6 6.2A2 2 0 0 0 21 18V6.5Z" />
            </svg>
          </Mark>
        </Action>
        <Action label="Instagram" onClick={() => void openInstagram()}>
          <Mark className="bg-[radial-gradient(circle_at_30%_110%,#fdf497_0,#fd5949_45%,#d6249f_70%,#285AEB_100%)] text-white">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <path
                fill="currentColor"
                d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm8 1.8H8A3.2 3.2 0 0 0 4.8 8v8A3.2 3.2 0 0 0 8 19.2h8A3.2 3.2 0 0 0 19.2 16V8A3.2 3.2 0 0 0 16 4.8ZM12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2Zm0 1.6A2.2 2.2 0 1 0 14.2 12 2.2 2.2 0 0 0 12 9.8Zm4.35-2.55a.9.9 0 1 1-.9.9.9.9 0 0 1 .9-.9Z"
              />
            </svg>
          </Mark>
        </Action>
        <Action label="X" href={xShareUrl(message)}>
          <Mark className="bg-black text-white">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
              <path
                fill="currentColor"
                d="M14.7 10.3 21.4 3h-1.6l-5.8 6.4L9.2 3H3.4l7 10.1L3.4 21h1.6l6.2-6.8 4.9 6.8h5.8l-7.2-10.7Zm-2.2 2.4-.7-1L5.6 4.2h2.4l4.6 6.5.7 1 6 8.4h-2.4l-4.4-6.4Z"
              />
            </svg>
          </Mark>
        </Action>
      </div>
      <div className="flex justify-center">
        <Action label="Share" onClick={() => void nativeShare()}>
          <Mark className="bg-primary text-primary-foreground">
            <Share2 className="size-5" />
          </Mark>
        </Action>
      </div>
      {extra}
    </div>
  );
}
