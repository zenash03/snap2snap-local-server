"use client";

import { useEffect, useState } from "react";
import { apiFetch, reportApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

type GuideComment = {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
};

type GuideCommentsProps = {
  guideSlug: string;
};

function formatCommentDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

const fieldClass =
  "w-full rounded-2xl border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25";

export function GuideComments({ guideSlug }: GuideCommentsProps) {
  const [comments, setComments] = useState<GuideComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadComments() {
      try {
        const res = await apiFetch<{ comments: GuideComment[] }>(
          `/public/guides/${guideSlug}/comments`
        );
        if (!cancelled) {
          setComments(res.comments);
        }
      } catch (err) {
        reportApiError(err, "Failed to load comments");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadComments();
    return () => {
      cancelled = true;
    };
  }, [guideSlug]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = authorName.trim();
    const trimmedEmail = authorEmail.trim();
    const trimmedBody = body.trim();

    if (!trimmedName || !trimmedEmail || !trimmedBody) {
      setError("Name, email, and comment are required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ comment: GuideComment }>(
        `/public/guides/${guideSlug}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authorName: trimmedName,
            authorEmail: trimmedEmail,
            body: trimmedBody,
          }),
        }
      );

      setComments((current) => [res.comment, ...current]);
      setBody("");
      setError(null);
    } catch (err) {
      reportApiError(err, "Failed to post comment");
      setError("Could not post your comment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="guide-comments" className="mt-16 scroll-mt-28 border-t border-border pt-12">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
          Join the conversation
        </h2>
        <span className="shrink-0 text-sm text-muted-foreground">
          {loading ? "…" : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Questions or thoughts? Leave your name and email so we can reply. Your
        email is never shown.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        <label htmlFor="comment-body" className="sr-only">
          Your comment
        </label>
        <textarea
          id="comment-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Write your comment"
          rows={4}
          className={cn(fieldClass, "resize-y py-3 leading-6")}
          required
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            aria-label="Your name"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            placeholder="Your name"
            className={cn(fieldClass, "h-12")}
            required
          />
          <input
            aria-label="Your email"
            type="email"
            value={authorEmail}
            onChange={(event) => setAuthorEmail(event.target.value)}
            placeholder="Your email"
            className={cn(fieldClass, "h-12")}
            required
          />
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--highlight)] px-7 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Posting…" : "Post comment"}
          </button>
        </div>
      </form>

      <div className="mt-10 space-y-5">
        {!loading && comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Be the first to comment.</p>
        ) : null}

        {comments.map((comment) => (
          <article key={comment.id} className="flex gap-4">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground"
            >
              {initials(comment.authorName)}
            </span>
            <div className="min-w-0 flex-1 rounded-2xl border border-border bg-card px-5 py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-semibold">{comment.authorName}</span>
                <span className="text-xs text-muted-foreground">
                  {formatCommentDate(comment.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm leading-7 text-foreground/85">{comment.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}