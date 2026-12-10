"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";
import { ThemeEditor, themeJson, type AdminTheme } from "@/components/admin/theme-editor";

export default function AdminThemePage() {
  const params = useParams<{ id: string }>();
  const [theme, setTheme] = useState<AdminTheme | null>(null);

  const onSuccess = useCallback((result: { theme: AdminTheme }) => {
    setTheme(result.theme);
  }, []);

  const loading = useAdminDetailLoad({
    path: `/admin/themes/${params.id}`,
    deps: [params.id],
    onSuccess,
    errorMessage: "Failed to load the theme.",
  });

  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin/themes" className="text-sm text-muted-foreground hover:underline">
          ← Themes
        </Link>
        <h1 className="mt-1 font-heading text-2xl">{theme?.definition.name ?? "Theme"}</h1>
        {theme && (
          <p className="mt-1 text-sm text-muted-foreground">
            {theme.id} · version {theme.definition.version} · {theme.source === "builtin" ? "built-in" : "custom"}
          </p>
        )}
      </div>
      {loading || !theme ? (
        <LoadingIndicator label="Loading theme…" className="py-16" />
      ) : (
        <ThemeEditor
          key={`${theme.id}-${theme.definition.version}`}
          existing={theme}
          initialJson={themeJson(theme.definition)}
          onSaved={setTheme}
        />
      )}
    </div>
  );
}
