"use client";

import { FormEvent, useState } from "react";
import { apiFetch, reportApiError } from "@/lib/api";
import { saveGuestSession } from "@/lib/guest-session";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function GuestRecoveryDialog({
  slug,
  open,
  onOpenChange,
  onRestored,
}: {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: (guest: { guestId: string; displayName: string }) => void;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const requestCode = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      const response = await apiFetch<{ message: string }>(`/e/${slug}/guest/recovery/request`, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setSent(true);
      setNote(response.message);
    } catch (error) {
      reportApiError(error, "Could not send a verification code");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch<{ guestId: string; displayName: string }>(
        `/e/${slug}/guest/recovery/verify`,
        {
          method: "POST",
          body: JSON.stringify({ email, code }),
        }
      );
      saveGuestSession(slug, response.displayName, response.guestId);
      onRestored(response);
      onOpenChange(false);
    } catch (error) {
      reportApiError(error, "That code could not be verified");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Protect my identity</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Add an email to restore this guest profile on another device. Snap2Snap sends a one-time code. It does not create an organizer account.
        </p>
        <form className="space-y-3" onSubmit={sent ? verifyCode : requestCode}>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email address"
            className="h-11 w-full rounded-xl border px-3 text-sm"
          />
          {sent && (
            <input
              inputMode="numeric"
              pattern="\d{6}"
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="6-digit code"
              className="h-11 w-full rounded-xl border px-3 text-sm"
            />
          )}
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
          <Button type="submit" disabled={busy} className="rounded-xl">
            {busy ? "Please wait…" : sent ? "Verify code" : "Email me a code"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
