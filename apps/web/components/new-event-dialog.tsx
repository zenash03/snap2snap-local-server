"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiFetch, reportApiError, showErrorAlert } from "@/lib/api";
import { invalidateOrganizerEventsCache } from "@/lib/organizer-events";
import { EVENT_CATEGORIES, type EventCategory } from "@/lib/event-categories";
import { cn } from "@/lib/utils";
import { EventTemplatePicker } from "@/components/event-template-picker";
import { suggestedThemeId } from "@/lib/event-templates";
import { useEventThemes } from "@/lib/use-event-themes";

import {
  EVENT_PLANS,
  ORGANIZER_PLANS_UI_ENABLED,
  eventPlanSettingsPath,
  type EventPlan,
} from "@/lib/plans";

type NewEventDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function NewEventDialog({ open, onOpenChange }: NewEventDialogProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<EventCategory>("party");
  const [plan, setPlan] = useState<EventPlan>("free");
  const [creating, setCreating] = useState(false);
  // Follows the category's suggested design until the organizer picks one.
  const [pickedTemplate, setPickedTemplate] = useState<string | null>(null);
  const themes = useEventThemes();
  const template = pickedTemplate ?? (themes ? suggestedThemeId(themes, category) : "classic");
  const selectedTheme = themes?.find((theme) => theme.id === template);
  const paidPlanChosen = ORGANIZER_PLANS_UI_ENABLED && (plan === "premium" || plan === "pro");

  const resetForm = () => {
    setName("");
    setDate("");
    setCategory("party");
    setPlan("free");
    setPickedTemplate(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showErrorAlert("Name is required");
      return;
    }

    setCreating(true);

    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        category,
      };
      if (selectedTheme) {
        body.template = selectedTheme.id;
      }

      if (date) {
        body.eventDate = new Date(date).toISOString();
      }

      const created = await apiFetch("/events", {
        method: "POST",
        body: JSON.stringify(body),
      });

      const event = created as { slug: string };
      invalidateOrganizerEventsCache();

      onOpenChange(false);
      resetForm();
      if (typeof window !== "undefined") {
        localStorage.setItem("eventphoto_current_slug", event.slug);
      }
      const paidCheckout =
        ORGANIZER_PLANS_UI_ENABLED &&
        (plan === "premium" || plan === "pro");
      router.push(
        paidCheckout
          ? eventPlanSettingsPath(event.slug, plan as "premium" | "pro")
          : `/events/${event.slug}`
      );
    } catch (err) {
      console.error(err);
      reportApiError(err, "Failed to create event");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) resetForm();
      }}
    >
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add new event</DialogTitle>
        </DialogHeader>

        <form className="space-y-4 pt-2 text-sm" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <label className="text-xs font-medium">
              What&apos;s the event title? <span className="text-destructive">*</span>
            </label>
            <input
              className="w-full rounded-md border px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dan and Rachel Wedding"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">When does it happen?</label>
            <input
              type="date"
              className="w-full rounded-md border px-3 py-2 text-sm"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium">
              What are you up to? <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    "rounded-xl border px-2 py-2 text-xs font-medium transition-colors",
                    category === cat.value
                      ? "border-primary bg-primary/5 text-primary dark:bg-accent"
                      : "hover:border-primary/40"
                  )}
                >
                  {cat.emoji} {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium">Design</label>
            <p className="text-[11px] text-muted-foreground">
              Styles the guest page and the collage frames. You can change it later in event settings.
            </p>
            {/* New events start on Free: paid designs can be chosen now and go live with Premium or Pro. */}
            <EventTemplatePicker
              value={template}
              onChange={setPickedTemplate}
              eventName={name}
              paidActive={paidPlanChosen}
            />
            {selectedTheme?.tier === "paid" && (
              <p className="rounded-lg bg-muted px-3 py-2 text-[11px] text-muted-foreground">
                {paidPlanChosen
                  ? `${selectedTheme.name} goes live for guests once checkout is complete.`
                  : `${selectedTheme.name} is a Premium design. Guests see it once this event is on Premium or Pro; until then they see Snap2Snap.`}
              </p>
            )}
          </div>

          {ORGANIZER_PLANS_UI_ENABLED ? (
            <div className="space-y-2">
              <label className="text-xs font-medium">Choose a plan</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.values(EVENT_PLANS) as (typeof EVENT_PLANS)[EventPlan][]).map(
                  (details) => (
                    <button
                      key={details.id}
                      type="button"
                      onClick={() => setPlan(details.id)}
                      className={cn(
                        "rounded-xl border px-2 py-2 text-left transition-colors",
                        plan === details.id
                          ? "border-primary bg-primary/5 text-primary dark:bg-accent"
                          : "hover:border-primary/40"
                      )}
                    >
                      <div className="text-xs font-medium">{details.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {details.price}
                      </div>
                    </button>
                  )
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {plan === "free"
                  ? "Starts on Free. Password protection and POV are in event settings after you choose Premium or Pro."
                  : `Created on Free, then opens checkout for ${EVENT_PLANS[plan].name}.`}
              </p>
            </div>
          ) : null}

          <DialogFooter className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={creating}>
              {creating ? "Creating…" : "Create Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
