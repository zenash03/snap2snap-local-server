"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";
import { EventTemplatePreview } from "@/components/event-template-picker";
import { STATUS_LABELS, type AdminTheme } from "@/components/admin/theme-editor";
import { themeToTemplate } from "@/lib/event-templates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AdminThemesPage() {
  const [themes, setThemes] = useState<AdminTheme[]>([]);

  const onSuccess = useCallback((result: { themes: AdminTheme[] }) => {
    setThemes(result.themes);
  }, []);

  const loading = useAdminDetailLoad({
    path: "/admin/themes",
    deps: [],
    onSuccess,
    errorMessage: "Failed to load themes.",
  });

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Themes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Designs organizers pick for the guest page and collage frames. Built-in themes come from the repo; custom
            themes are made here from JSON.
          </p>
        </div>
        <Link href="/admin/themes/new" className={cn(buttonVariants())}>
          New theme
        </Link>
      </div>
      {loading ? (
        <LoadingIndicator label="Loading themes…" className="py-16" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">Preview</TableHead>
              <TableHead>Theme</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="text-right">Events</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {themes.map((theme) => (
              <TableRow key={theme.id}>
                <TableCell>
                  <EventTemplatePreview
                    template={themeToTemplate(theme.definition)}
                    eventName={theme.definition.name}
                    className="w-24 rounded-md border"
                  />
                </TableCell>
                <TableCell>
                  <div className="font-medium">{theme.definition.name}</div>
                  <div className="text-muted-foreground">
                    {theme.id} · v{theme.definition.version}
                    {theme.isDefault ? " · default" : ""}
                  </div>
                </TableCell>
                <TableCell>{theme.definition.tier === "paid" ? "Premium / Pro" : "Every plan"}</TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      theme.status === "published"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {STATUS_LABELS[theme.status].label}
                  </span>
                </TableCell>
                <TableCell>{theme.source === "builtin" ? "Built-in" : "Custom"}</TableCell>
                <TableCell className="text-right tabular-nums">{theme.eventCount}</TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`/admin/themes/${theme.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    {theme.source === "builtin" ? "View" : "Edit"}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
