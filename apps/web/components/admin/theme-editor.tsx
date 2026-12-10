"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CopyIcon, DownloadIcon, ImagePlusIcon, Trash2Icon } from "lucide-react";
import { apiFetch, reportApiError, showSuccessToast } from "@/lib/api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { showErrorAlert } from "@/lib/error-alert";
import type { ThemeDefinition, ThemeImageUrls } from "@/lib/event-templates";
import { Button, buttonVariants } from "@/components/ui/button";
import { ThemePreview } from "@/components/admin/theme-preview";
import { cn } from "@/lib/utils";

export type ThemeStatus = "published" | "hidden" | "draft";

export type AdminTheme = {
  id: string;
  status: ThemeStatus;
  source: "builtin" | "custom";
  isDefault: boolean;
  eventCount: number;
  definition: ThemeDefinition;
  /** Loadable URLs for the theme's uploaded frame images. */
  imageUrls?: ThemeImageUrls;
};

type UploadedFrame = {
  src: string;
  url: string | null;
  size: "story" | "post" | "square";
  area: { x: number; y: number; w: number; h: number };
};

type JsonFrame = { style: string; label?: string; images?: Record<string, unknown> };

/**
 * Puts an uploaded frame image into the theme JSON: into the last image frame
 * that has no image for this size yet, otherwise as a new image frame.
 * Returns the new JSON text and what was done, or an error.
 */
export function addFrameImageToJson(text: string, upload: UploadedFrame): { text: string; message: string } | { error: string } {
  let theme: { collage?: { frames?: JsonFrame[] } };
  try {
    theme = JSON.parse(text);
  } catch {
    return { error: "Fix the JSON first, then add the image." };
  }
  const frames = theme.collage?.frames;
  if (!Array.isArray(frames)) return { error: "The theme needs a collage.frames list." };
  const image = { src: upload.src, area: upload.area };
  const target = [...frames].reverse().find((frame) => frame.style === "image" && frame.images && !frame.images[upload.size]);
  let message: string;
  if (target) {
    target.images![upload.size] = image;
    message = `Added as the ${upload.size} image of "${target.label ?? "image frame"}".`;
  } else {
    if (frames.length >= 8) return { error: "A theme has at most 8 frames. Remove one first." };
    frames.push({ style: "image", label: "Photo frame", images: { [upload.size]: image } } as JsonFrame);
    message = `Added a new "Photo frame" with this ${upload.size} image. Rename it in the JSON.`;
  }
  return { text: `${JSON.stringify(theme, null, 2)}\n`, message };
}

export const STATUS_LABELS: Record<ThemeStatus, { label: string; hint: string }> = {
  published: { label: "Published", hint: "Organizers can pick it." },
  hidden: { label: "Hidden", hint: "Not offered any more; events already using it keep it." },
  draft: { label: "Draft", hint: "Only visible here. Events can't use it yet." },
};

type Check =
  | { state: "checking" }
  | { state: "syntax"; message: string }
  | { state: "invalid"; errors: string[] }
  | { state: "valid"; theme: ThemeDefinition };

/** Pretty JSON for the editor, with the schema link editors use for autocomplete. */
export function themeJson(definition: ThemeDefinition) {
  return `${JSON.stringify({ $schema: "./theme.schema.json", ...definition }, null, 2)}\n`;
}

function downloadJson(definition: ThemeDefinition) {
  const blob = new Blob([themeJson(definition)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${definition.id}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * JSON editor for one theme, checked by the API as you type, with a live
 * preview. `existing` is null when creating a theme.
 */
export function ThemeEditor({
  existing,
  initialJson,
  onSaved,
}: {
  existing: AdminTheme | null;
  initialJson: string;
  /** Called with the stored theme after saving changes to an existing one. */
  onSaved?: (theme: AdminTheme) => void;
}) {
  const router = useRouter();
  const [text, setText] = useState(initialJson);
  // The API's verdict, remembered with the text it was for.
  const [verdict, setVerdict] = useState<{ text: string; check: Check } | null>(null);
  const [lastValid, setLastValid] = useState<ThemeDefinition | null>(existing?.definition ?? null);
  const [status, setStatus] = useState<ThemeStatus>(existing?.status ?? "draft");
  const [busy, setBusy] = useState(false);
  const [imageUrls, setImageUrls] = useState<ThemeImageUrls>(existing?.imageUrls ?? {});
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const debounced = useDebouncedValue(text, 400);
  const readOnly = existing?.source === "builtin";

  // Parse locally for syntax errors, then let the API apply every theme rule.
  const parsed = useMemo((): { ok: true; value: unknown } | { ok: false; message: string } => {
    try {
      return { ok: true, value: JSON.parse(debounced) };
    } catch (error) {
      return { ok: false, message: (error as Error).message };
    }
  }, [debounced]);

  useEffect(() => {
    if (!("value" in parsed)) return;
    let active = true;
    apiFetch<{ ok: boolean; theme?: ThemeDefinition; errors?: string[]; imageUrls?: ThemeImageUrls }>("/admin/themes/validate", {
      method: "POST",
      body: JSON.stringify({ definition: parsed.value }),
    })
      .then((result): Check => {
        if (result.imageUrls && active) setImageUrls((prev) => ({ ...prev, ...result.imageUrls }));
        return result.ok && result.theme
          ? { state: "valid", theme: result.theme }
          : { state: "invalid", errors: result.errors ?? ["The theme has problems."] };
      })
      .catch((): Check => ({ state: "invalid", errors: ["Couldn't reach the API to check the theme."] }))
      .then((next) => {
        if (!active) return;
        setVerdict({ text: debounced, check: next });
        if (next.state === "valid") setLastValid(next.theme);
      });
    return () => {
      active = false;
    };
  }, [parsed, debounced]);

  const check: Check =
    "message" in parsed
      ? { state: "syntax", message: parsed.message }
      : verdict?.text === debounced
        ? verdict.check
        : { state: "checking" };

  const dirty = text !== initialJson;
  const canSave = !readOnly && check.state === "valid" && text === debounced && (existing ? dirty : true);

  const save = async () => {
    if (check.state !== "valid") return;
    setBusy(true);
    try {
      if (existing) {
        const result = await apiFetch<{ theme: AdminTheme }>(`/admin/themes/${existing.id}`, {
          method: "PUT",
          body: JSON.stringify({ definition: check.theme }),
        });
        showSuccessToast("Theme saved", "Events using it show the new version right away.");
        onSaved?.(result.theme);
      } else {
        await apiFetch("/admin/themes", {
          method: "POST",
          body: JSON.stringify({ definition: check.theme, status }),
        });
        showSuccessToast("Theme created", STATUS_LABELS[status].hint);
        router.replace(`/admin/themes/${check.theme.id}`);
      }
    } catch (error) {
      reportApiError(error, "Couldn't save the theme");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (next: ThemeStatus) => {
    if (!existing) {
      setStatus(next);
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/admin/themes/${existing.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      setStatus(next);
      showSuccessToast(`Theme ${STATUS_LABELS[next].label.toLowerCase()}`, STATUS_LABELS[next].hint);
    } catch (error) {
      reportApiError(error, "Couldn't change the status");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!existing || !window.confirm(`Delete the theme "${existing.definition.name}"? This can't be undone.`)) return;
    setBusy(true);
    try {
      await apiFetch(`/admin/themes/${existing.id}`, { method: "DELETE" });
      showSuccessToast("Theme deleted");
      router.replace("/admin/themes");
    } catch (error) {
      reportApiError(error, "Couldn't delete the theme");
      setBusy(false);
    }
  };

  const uploadFrameImage = async (file: File) => {
    setUploading(true);
    try {
      const upload = await apiFetch<UploadedFrame>("/admin/themes/assets", {
        method: "POST",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (upload.url) setImageUrls((prev) => ({ ...prev, [upload.src]: upload.url! }));
      const result = addFrameImageToJson(text, upload);
      if ("error" in result) {
        showErrorAlert(`Uploaded as ${upload.src}, but couldn't add it to the JSON: ${result.error}`);
        return;
      }
      setText(result.text);
      showSuccessToast("Frame image uploaded", result.message);
    } catch (error) {
      reportApiError(error, "Couldn't upload the frame image");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const lineCount = useMemo(() => text.split("\n").length, [text]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            Status
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={status}
              disabled={busy || existing?.isDefault}
              onChange={(e) => void changeStatus(e.target.value as ThemeStatus)}
            >
              {(Object.keys(STATUS_LABELS) as ThemeStatus[]).map((key) => (
                <option key={key} value={key}>
                  {STATUS_LABELS[key].label}
                </option>
              ))}
            </select>
          </label>
          <span className="text-xs text-muted-foreground">
            {existing?.isDefault ? "The default theme is always published." : STATUS_LABELS[status].hint}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            {lastValid && (
              <Button type="button" variant="outline" size="sm" onClick={() => downloadJson(lastValid)}>
                <DownloadIcon /> Export JSON
              </Button>
            )}
            {existing && (
              <Link
                href={`/admin/themes/new?from=${existing.id}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                <CopyIcon /> Duplicate
              </Link>
            )}
            {existing?.source === "custom" && (
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void remove()}>
                <Trash2Icon /> Delete
              </Button>
            )}
          </div>
        </div>

        {readOnly && (
          <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            Built-in theme, read-only here: it comes from{" "}
            <code>packages/shared/themes/{existing?.id}.json</code>. Duplicate it to make a custom version, or edit
            the file and run <code>pnpm themes:sync</code>.
          </p>
        )}

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
            <input
              ref={fileRef}
              type="file"
              accept="image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFrameImage(file);
              }}
            />
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <ImagePlusIcon /> {uploading ? "Uploading…" : "Upload frame image"}
            </Button>
            <span className="min-w-0 flex-1">
              PNG with a transparent window for the photos: 1080×1920 (Story), 1080×1350 (Post) or 1080×1080
              (Square). The window is found automatically.
            </span>
          </div>
        )}

        <textarea
          aria-label="Theme JSON"
          spellCheck={false}
          readOnly={readOnly}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={Math.min(Math.max(lineCount + 1, 24), 48)}
          className="w-full rounded-lg border bg-background p-3 font-mono text-xs leading-relaxed outline-none focus:border-primary"
        />

        <div aria-live="polite" className="text-sm">
          {check.state === "checking" && <p className="text-muted-foreground">Checking…</p>}
          {check.state === "syntax" && <p className="text-destructive">Not valid JSON: {check.message}</p>}
          {check.state === "invalid" && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
              <p className="mb-1 font-medium text-destructive">Fix these before saving:</p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs">
                {check.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          {check.state === "valid" && <p className="text-emerald-600 dark:text-emerald-400">Theme looks good.</p>}
        </div>

        {!readOnly && (
          <div className="flex items-center gap-3">
            <Button type="button" disabled={!canSave || busy} onClick={() => void save()}>
              {busy ? "Saving…" : existing ? "Save changes" : "Create theme"}
            </Button>
            {existing && existing.eventCount > 0 && (
              <span className="text-xs text-muted-foreground">
                {existing.eventCount} event{existing.eventCount === 1 ? " uses" : "s use"} this theme.
              </span>
            )}
          </div>
        )}
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        {lastValid ? (
          <ThemePreview theme={lastValid} imageUrls={imageUrls} />
        ) : (
          <p className="text-sm text-muted-foreground">The preview appears once the JSON is valid.</p>
        )}
      </div>
    </div>
  );
}
