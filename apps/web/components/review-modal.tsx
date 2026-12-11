"use client";

import { useRef, useState } from "react";
import { Check, ImagePlus, Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch, reportApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

type UploadUrlResponse = { uploadUrl: string; key: string };

const labelClass = "px-1 text-xs font-semibold text-foreground";
const fieldClass =
  "w-full rounded-2xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25";

export function ReviewModal({
  onSubmitted,
}: {
  onSubmitted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [experience, setExperience] = useState("");
  const [email, setEmail] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function resetForm() {
    setName("");
    setRating(0);
    setHoverRating(0);
    setExperience("");
    setEmail("");
    setPhotoFile(null);
    setError(null);
    setSubmitted(false);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) resetForm();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedExperience = experience.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || rating === 0 || !trimmedExperience) {
      setError("Please add your name, a rating, and your experience.");
      return;
    }

    if (photoFile && photoFile.size > MAX_PHOTO_BYTES) {
      setError("Photo must be smaller than 8MB.");
      return;
    }

    setSubmitting(true);
    try {
      let photoKey: string | undefined;

      if (photoFile) {
        const uploadTarget = await apiFetch<UploadUrlResponse>(
          "/public/testimonials/upload-url",
          {
            method: "POST",
            body: JSON.stringify({
              contentType: photoFile.type,
              fileSize: photoFile.size,
            }),
          }
        );

        const uploadRes = await fetch(uploadTarget.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": photoFile.type },
          body: photoFile,
        });
        if (!uploadRes.ok) throw new Error("Photo upload failed");

        photoKey = uploadTarget.key;
      }

      await apiFetch("/public/testimonials", {
        method: "POST",
        body: JSON.stringify({
          authorName: trimmedName,
          authorEmail: trimmedEmail || undefined,
          rating,
          quote: trimmedExperience,
          photoKey,
        }),
      });

      setSubmitted(true);
      onSubmitted?.();
    } catch (err) {
      reportApiError(err, "Failed to submit your review");
      setError("Could not submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-shine group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
      >
        <Star aria-hidden="true" className="size-4" />
        Share your story
      </button>

      <DialogContent className="max-h-[92vh] max-w-lg gap-0 overflow-y-auto rounded-[2rem] p-6 sm:p-8">
        {submitted ? (
          <div className="flex flex-col items-center py-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-[var(--highlight)] text-[var(--highlight-foreground)]">
              <Check aria-hidden="true" className="size-7" />
            </span>
            <DialogHeader className="mt-5">
              <DialogTitle className="text-2xl font-semibold tracking-[-0.04em]">
                Thank you!
              </DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-6">
                Your review will appear on the Wall of Love once it&apos;s been
                reviewed.
              </DialogDescription>
            </DialogHeader>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--highlight)] px-8 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-2xl font-semibold tracking-[-0.04em]">
                Share your story
              </DialogTitle>
              <DialogDescription className="text-sm leading-6">
                Tell other hosts how Snap2Snap worked at your event.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <label htmlFor="review-name" className={labelClass}>
                Your name
              </label>
              <input
                id="review-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={cn(fieldClass, "h-12")}
                required
              />
            </div>

            <div className="space-y-1.5">
              <span className={labelClass}>Rating</span>
              <div className="flex gap-1" onMouseLeave={() => setHoverRating(0)}>
                {Array.from({ length: 5 }).map((_, index) => {
                  const value = index + 1;
                  const filled = value <= (hoverRating || rating);

                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      onMouseEnter={() => setHoverRating(value)}
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                      aria-pressed={value === rating}
                      className="p-0.5"
                    >
                      <Star
                        className={cn(
                          "size-8 transition",
                          filled
                            ? "fill-[var(--highlight)] text-[var(--highlight)]"
                            : "fill-transparent text-border"
                        )}
                        strokeWidth={1.5}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-experience" className={labelClass}>
                Tell us about your experience
              </label>
              <textarea
                id="review-experience"
                value={experience}
                onChange={(event) => setExperience(event.target.value)}
                placeholder="What did you like? What made your event better?"
                rows={4}
                className={cn(fieldClass, "resize-y py-3 leading-6")}
                required
              />
            </div>

            <div className="space-y-1.5">
              <span className={labelClass}>Photo from your event (optional)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-background px-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <ImagePlus aria-hidden="true" className="size-5 shrink-0" />
                <span className="truncate">
                  {photoFile ? photoFile.name : "Upload a photo"}
                </span>
              </button>
              <p className="px-1 text-xs leading-5 text-muted-foreground">
                Share a photo of Snap2Snap in action. Identifying information
                will be censored.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-email" className={labelClass}>
                Your email (optional)
              </label>
              <input
                id="review-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className={cn(fieldClass, "h-12")}
              />
              <p className="px-1 text-xs leading-5 text-muted-foreground">
                Never shared. Only used to verify you as a customer.
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting…" : "Submit review"}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}