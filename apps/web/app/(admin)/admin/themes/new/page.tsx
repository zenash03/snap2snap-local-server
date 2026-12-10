"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { adminApiFetch } from "@/lib/admin-api";
import { CLASSIC_THEME, type ThemeDefinition } from "@/lib/event-templates";
import { LoadingIndicator } from "@/components/loading-indicator";
import { ThemeEditor, themeJson, type AdminTheme } from "@/components/admin/theme-editor";

/** A copy of a theme with a fresh id and name, as a starting point. */
function starterFrom(source: ThemeDefinition): ThemeDefinition {
  return {
    ...source,
    id: `${source.id}-copy`.slice(0, 40),
    name: `${source.name} (copy)`.slice(0, 40),
    version: 1,
  };
}

function NewThemeEditor() {
  const from = useSearchParams().get("from") ?? DEFAULT_SOURCE;
  const [initialJson, setInitialJson] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApiFetch<{ theme: AdminTheme }>(`/admin/themes/${encodeURIComponent(from)}`)
      .then((result) => result.theme.definition)
      .catch(() => CLASSIC_THEME)
      .then((source) => {
        if (active) setInitialJson(themeJson(starterFrom(source)));
      });
    return () => {
      active = false;
    };
  }, [from]);

  if (!initialJson) return <LoadingIndicator label="Loading…" className="py-16" />;
  return <ThemeEditor existing={null} initialJson={initialJson} />;
}

const DEFAULT_SOURCE = "classic";

export default function NewAdminThemePage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin/themes" className="text-sm text-muted-foreground hover:underline">
          ← Themes
        </Link>
        <h1 className="mt-1 font-heading text-2xl">New theme</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Edit the JSON on the left; the preview updates as you type. Change <code>id</code> and <code>name</code>{" "}
          first. Themes start as drafts, visible only here, until you publish them.
        </p>
      </div>
      <Suspense fallback={<LoadingIndicator label="Loading…" className="py-16" />}>
        <NewThemeEditor />
      </Suspense>
    </div>
  );
}
