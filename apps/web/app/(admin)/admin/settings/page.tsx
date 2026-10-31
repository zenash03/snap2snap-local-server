"use client";

import { FormEvent, useCallback, useState } from "react";
import { apiFetch, reportApiError, showSuccessToast } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";

type Settings = {
  siteName: string;
  supportEmail: string;
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const onSuccess = useCallback((result: { settings: Settings }) => {
    setSettings(result.settings);
    setFailed(false);
  }, []);

  const onError = useCallback(() => {
    setFailed(true);
  }, []);

  const loading = useAdminDetailLoad({
    path: "/admin/settings",
    deps: [],
    onSuccess,
    onError,
    errorMessage: "Failed to load settings.",
  });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const result = await apiFetch<{ settings: Settings }>("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(result.settings);
      showSuccessToast("Settings saved");
    } catch (err) {
      reportApiError(err, "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (failed) {
    return <p className="text-sm text-muted-foreground">Settings could not be loaded.</p>;
  }

  if (loading || !settings) {
    return <LoadingIndicator label="Loading settings…" className="py-16" />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Platform name and the address guests can use for support.
        </p>
      </div>
      <form onSubmit={onSubmit} className="grid max-w-md gap-4">
        <label className="grid gap-1.5">
          <Label>Site name</Label>
          <Input
            value={settings.siteName}
            onChange={(event) =>
              setSettings({ ...settings, siteName: event.target.value })
            }
            required
          />
        </label>
        <label className="grid gap-1.5">
          <Label>Support email</Label>
          <Input
            type="email"
            value={settings.supportEmail}
            onChange={(event) =>
              setSettings({ ...settings, supportEmail: event.target.value })
            }
            placeholder="support@example.com"
          />
        </label>
        <div>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>
      <p className="max-w-md text-xs text-muted-foreground">
        Who can open this admin area is set with ADMIN_EMAILS on the API, not on this page.
      </p>
    </div>
  );
}
