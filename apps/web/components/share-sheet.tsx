"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  canUseNativeShare,
  gmailShareUrl,
  mailtoShareUrl,
  whatsAppShareUrl,
} from "@/lib/share-links";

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
  const [copied, setCopied] = useState<"link" | "message" | null>(null);
  const native = useMemo(() => canUseNativeShare(typeof navigator === "undefined" ? undefined : navigator), []);
  const subject = title;

  const copy = async (value: string, kind: "link" | "message") => {
    await navigator.clipboard.writeText(value);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const nativeShare = async () => {
    if (!native) return;
    try {
      await navigator.share({ title, text: message, url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copy(message, "message");
    }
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
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="rounded-xl" onClick={() => copy(url, "link")}>
          {copied === "link" ? "Link copied" : "Copy link"}
        </Button>
        <Button type="button" variant="outline" className="rounded-xl" onClick={() => copy(message, "message")}>
          {copied === "message" ? "Message copied" : "Copy announcement"}
        </Button>
        <a className="inline-flex h-8 items-center rounded-xl border px-3 text-sm" href={whatsAppShareUrl(message)} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a className="inline-flex h-8 items-center rounded-xl border px-3 text-sm" href={mailtoShareUrl(subject, message)}>
          Email
        </a>
        <a className="inline-flex h-8 items-center rounded-xl border px-3 text-sm" href={gmailShareUrl(subject, message)} target="_blank" rel="noreferrer">
          Gmail
        </a>
        {native ? (
          <Button type="button" className="rounded-xl" onClick={() => void nativeShare()}>
            Share
          </Button>
        ) : (
          <p className="w-full text-xs text-muted-foreground">
            This browser cannot open the device share sheet. Copy the link or message instead.
          </p>
        )}
      </div>
      {extra}
    </div>
  );
}
