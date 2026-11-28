"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminApiFetch } from "@/lib/admin-api";
import { reportApiError, showErrorAlert, showSuccessToast, apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingIndicator } from "@/components/loading-indicator";

type PlanCapabilities = {
  maxMediaCount: number;
  moderation: boolean;
  passwordProtection: boolean;
  customization: boolean;
  zipDownload: boolean;
  guestLikes: boolean;
  pov: boolean;
  revealDate: boolean;
  photoWall: boolean;
  deleteAll: boolean;
  uploadWindowMonths: number;
};

const EMPTY_CAPABILITIES: PlanCapabilities = {
  maxMediaCount: 100,
  moderation: false,
  passwordProtection: false,
  customization: false,
  zipDownload: false,
  guestLikes: false,
  pov: false,
  revealDate: false,
  photoWall: false,
  deleteAll: false,
  uploadWindowMonths: 1,
};

const CAPABILITY_FIELDS: {
  key: keyof Omit<PlanCapabilities, "maxMediaCount" | "uploadWindowMonths">;
  label: string;
}[] = [
  { key: "moderation", label: "Content moderation" },
  { key: "passwordProtection", label: "Password-protected gallery" },
  { key: "customization", label: "Custom cover and colors" },
  { key: "zipDownload", label: "ZIP download" },
  { key: "guestLikes", label: "Guest likes" },
  { key: "pov", label: "POV disposable-camera mode" },
  { key: "revealDate", label: "Scheduled gallery reveal" },
  { key: "photoWall", label: "Live photo wall / slideshow" },
  { key: "deleteAll", label: "Delete all photos and videos" },
];

type PlanRecord = {
  id: string;
  key: string;
  name: string;
  priceCents: number;
  originalPriceCents: number | null;
  billingNote: string;
  description: string;
  badge: string | null;
  sortOrder: number;
  active: boolean;
  features: string[];
  capabilities: PlanCapabilities;
};

function dollarsFromCents(cents: number | null) {
  if (cents == null) return "";
  return (cents / 100).toString();
}

function centsFromDollars(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

export function PlanForm({ planId }: { planId?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(Boolean(planId));
  const [saving, setSaving] = useState(false);
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [billingNote, setBillingNote] = useState("");
  const [description, setDescription] = useState("");
  const [badge, setBadge] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [active, setActive] = useState(true);
  const [features, setFeatures] = useState("");
  const [capabilities, setCapabilities] = useState<PlanCapabilities>(EMPTY_CAPABILITIES);

  useEffect(() => {
    if (!planId) return;
    let cancelled = false;

    const load = async () => {
      try {
        const result = await adminApiFetch<{ plan: PlanRecord }>(`/admin/plans/${planId}`);
        if (cancelled) return;
        const plan = result.plan;
        setKey(plan.key);
        setName(plan.name);
        setPrice(dollarsFromCents(plan.priceCents));
        setOriginalPrice(dollarsFromCents(plan.originalPriceCents));
        setBillingNote(plan.billingNote);
        setDescription(plan.description);
        setBadge(plan.badge ?? "");
        setSortOrder(String(plan.sortOrder));
        setActive(plan.active);
        setFeatures(plan.features.join("\n"));
        setCapabilities({ ...EMPTY_CAPABILITIES, ...plan.capabilities });
      } catch (err) {
        reportApiError(err, "Failed to load this plan.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [planId]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const priceCents = centsFromDollars(price);
    const originalPriceCents = originalPrice.trim()
      ? centsFromDollars(originalPrice)
      : null;
    const parsedSort = Number(sortOrder);

    if (priceCents == null || (originalPrice.trim() && originalPriceCents == null)) {
      showErrorAlert("Enter prices in dollars, like 30 or 49.99.");
      return;
    }

    if (!Number.isInteger(parsedSort) || parsedSort < 0) {
      showErrorAlert("Sort order must be a whole number.");
      return;
    }

    if (!Number.isInteger(capabilities.maxMediaCount) || capabilities.maxMediaCount < 1) {
      showErrorAlert("Upload limit must be a whole number of at least 1.");
      return;
    }

    if (
      !Number.isInteger(capabilities.uploadWindowMonths) ||
      capabilities.uploadWindowMonths < 1 ||
      capabilities.uploadWindowMonths > 36
    ) {
      showErrorAlert("Upload window must be a whole number of months from 1 to 36.");
      return;
    }

    const body = {
      name: name.trim(),
      priceCents,
      originalPriceCents,
      billingNote: billingNote.trim(),
      description: description.trim(),
      badge: badge.trim() || null,
      sortOrder: parsedSort,
      active,
      features: features
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      capabilities: {
        ...capabilities,
        maxMediaCount: Number(capabilities.maxMediaCount),
        uploadWindowMonths: Number(capabilities.uploadWindowMonths),
      },
    };

    setSaving(true);
    try {
      if (planId) {
        await apiFetch(`/admin/plans/${planId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        showSuccessToast("Plan saved");
      } else {
        const created = await apiFetch<{ plan: PlanRecord }>("/admin/plans", {
          method: "POST",
          body: JSON.stringify({ ...body, key: key.trim() }),
        });
        showSuccessToast("Plan created");
        router.replace(`/admin/plans/${created.plan.id}`);
      }
    } catch (err) {
      reportApiError(err, planId ? "Failed to save this plan." : "Failed to create this plan.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingIndicator label="Loading plan…" className="py-16" />;
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-xl gap-4">
      <Field label="Key">
        <Input
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="premium"
          disabled={Boolean(planId)}
          required
        />
      </Field>
      <Field label="Name">
        <Input value={name} onChange={(event) => setName(event.target.value)} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price (USD)">
          <Input
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="30"
            required
          />
        </Field>
        <Field label="Original price (USD)">
          <Input
            inputMode="decimal"
            value={originalPrice}
            onChange={(event) => setOriginalPrice(event.target.value)}
            placeholder="Optional"
          />
        </Field>
      </div>
      <Field label="Billing note">
        <Input
          value={billingNote}
          onChange={(event) => setBillingNote(event.target.value)}
          placeholder="One-time fee"
          required
        />
      </Field>
      <Field label="Description">
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
          rows={3}
          className="w-full rounded-md border border-input bg-transparent px-2.5 py-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Badge">
          <Input
            value={badge}
            onChange={(event) => setBadge(event.target.value)}
            placeholder="Optional"
          />
        </Field>
        <Field label="Sort order">
          <Input
            inputMode="numeric"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
            required
          />
        </Field>
      </div>
      <Field label="Upload limit">
        <Input
          inputMode="numeric"
          value={String(capabilities.maxMediaCount)}
          onChange={(event) =>
            setCapabilities((current) => ({
              ...current,
              maxMediaCount: Number(event.target.value),
            }))
          }
          required
        />
      </Field>
      <Field label="Upload window (months from the event date)">
        <Input
          inputMode="numeric"
          min={1}
          max={36}
          value={String(capabilities.uploadWindowMonths)}
          onChange={(event) =>
            setCapabilities((current) => ({
              ...current,
              uploadWindowMonths: Number(event.target.value),
            }))
          }
          required
        />
      </Field>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Event access</legend>
        <p className="text-xs text-muted-foreground">
          These switches apply to events whose plan is this key. Use free, premium, or pro.
          The list below is only the pricing-page copy.
        </p>
        {CAPABILITY_FIELDS.map((field) => (
          <label key={field.key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={capabilities[field.key]}
              onChange={(event) =>
                setCapabilities((current) => ({
                  ...current,
                  [field.key]: event.target.checked,
                }))
              }
            />
            {field.label}
          </label>
        ))}
      </fieldset>
      <Field label="Pricing page features">
        <textarea
          value={features}
          onChange={(event) => setFeatures(event.target.value)}
          rows={6}
          placeholder={"One feature per line"}
          className="w-full rounded-md border border-input bg-transparent px-2.5 py-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
        />
        Active on the pricing page
      </label>
      <div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : planId ? "Save plan" : "Create plan"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
    </label>
  );
}
