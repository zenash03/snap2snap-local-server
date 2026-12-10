"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Calendar, Camera, ImageIcon, MoreHorizontal, Plus } from "lucide-react";
import { apiFetch, reportApiError } from "@/lib/api";
import {
  fetchOrganizerEvents,
  getOrganizerEventsCache,
  invalidateOrganizerEventsCache,
} from "@/lib/organizer-events";
import { EventsGridSkeleton } from "@/components/organizer/organizer-loading-skeletons";
import { formatEventDate } from "@/lib/format-date";
import { getEventSchedulePhase, type EventSchedulePhase } from "@/lib/event-schedule";
import { cn } from "@/lib/utils";
import { NewEventDialog } from "@/components/new-event-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Event = {
  id: string;
  name: string;
  slug: string;
  eventDate: string | null;
  mediaCount: number;
  plan: string;
  createdAt: string;
  coverImageUrl?: string | null;
};

export default function EventsPage() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>(
    () => getOrganizerEventsCache<Event[]>() ?? []
  );
  const [loading, setLoading] = useState(
    () => !getOrganizerEventsCache<Event[]>()
  );
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [currentSlug, setCurrentSlug] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchOrganizerEvents<Event[]>();
        setEvents(res);
        if (typeof window !== "undefined") {
          setCurrentSlug(localStorage.getItem("eventphoto_current_slug"));
        }
      } catch (err) {
        reportApiError(err, "Failed to load events");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleOpenEvent = (slug: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("eventphoto_current_slug", slug);
    }
    router.push(`/events/${slug}`);
  };

  const handleDeleteEvent = async (evt: Event) => {
    const confirmed = window.confirm(
      `Delete "${evt.name}"? This cannot be undone. Events with a past date or any uploads cannot be deleted.`
    );
    if (!confirmed) return;

    try {
      await apiFetch(`/events/${evt.slug}`, { method: "DELETE" });
      invalidateOrganizerEventsCache();
      setEvents((prev) => prev.filter((item) => item.id !== evt.id));
      if (currentSlug === evt.slug) {
        setCurrentSlug(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("eventphoto_current_slug");
        }
      }
    } catch (err) {
      reportApiError(err, "Failed to delete event");
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {loading
            ? "Loading your events…"
            : events.length === 1
              ? "1 event"
              : `${events.length} events`}
        </p>
        <Button className="h-10 gap-1.5 rounded-xl px-4" onClick={() => setNewEventOpen(true)}>
          <Plus className="h-4 w-4" />
          Create event
        </Button>
      </div>

      {loading ? (
        <EventsGridSkeleton />
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-purple text-white">
            <ImageIcon className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-heading text-xl">Create your first event</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            You&apos;ll get a guest link and QR code, so everyone can add their photos to one album.
          </p>
          <Button className="mt-5 h-10 gap-1.5 rounded-xl px-4" onClick={() => setNewEventOpen(true)}>
            <Plus className="h-4 w-4" />
            Create event
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((evt) => (
            <EventCard
              key={evt.id}
              event={evt}
              isCurrent={currentSlug === evt.slug}
              onOpen={() => handleOpenEvent(evt.slug)}
              onSettings={() => router.push(`/events/${evt.slug}/settings`)}
              onDelete={() => void handleDeleteEvent(evt)}
            />
          ))}
          <button
            type="button"
            onClick={() => setNewEventOpen(true)}
            className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <Plus className="h-5 w-5" />
            </span>
            New event
          </button>
        </div>
      )}

      <NewEventDialog open={newEventOpen} onOpenChange={setNewEventOpen} />
    </div>
  );
}

const PHASE_BADGE: Record<EventSchedulePhase, { label: string; className: string }> = {
  ongoing: { label: "Live today", className: "bg-brand-lime text-brand-black-2" },
  upcoming: { label: "Upcoming", className: "bg-white/90 text-brand-black-2" },
  past: { label: "Past", className: "bg-black/55 text-white" },
  undated: { label: "No date", className: "bg-black/55 text-white" },
};

function EventCard({
  event,
  isCurrent,
  onOpen,
  onSettings,
  onDelete,
}: {
  event: Event;
  isCurrent: boolean;
  onOpen: () => void;
  onSettings: () => void;
  onDelete: () => void;
}) {
  const phase = PHASE_BADGE[getEventSchedulePhase(event.eventDate)];
  const uploads = event.mediaCount ?? 0;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-card shadow-[0_4px_24px_-8px_rgba(16,16,16,0.10)] transition-shadow hover:shadow-[0_10px_32px_-10px_rgba(16,16,16,0.22)] dark:shadow-none",
        isCurrent ? "border-primary ring-1 ring-primary" : "border-border"
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        aria-label={`Open ${event.name}`}
      >
        <div className="relative aspect-[16/9] overflow-hidden bg-brand-purple">
          {event.coverImageUrl ? (
            // Signed storage URL; next/image would need every storage host configured.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.coverImageUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-purple to-[var(--brand-purple-strong)]">
              <span className="font-heading text-5xl font-bold text-white/90">
                {event.name.trim().charAt(0).toUpperCase() || "E"}
              </span>
            </div>
          )}
          <div className="absolute left-3 top-3 flex gap-1.5">
            <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur", phase.className)}>
              {phase.label}
            </span>
            {isCurrent && (
              <span className="rounded-full bg-brand-purple px-2.5 py-1 text-[11px] font-semibold text-white">
                Current
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2 p-4">
          <h3 className="truncate font-heading text-lg leading-tight">{event.name}</h3>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {event.eventDate ? formatEventDate(event.eventDate) : "No date set"}
            </span>
            <span className="flex items-center gap-1.5">
              <Camera className="h-4 w-4" />
              {uploads === 1 ? "1 upload" : `${uploads} uploads`}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
              {event.plan} plan
            </span>
            <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
              Open
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          className="absolute right-3 top-3 rounded-full bg-black/45 p-1.5 text-white backdrop-blur transition-colors hover:bg-black/65"
          aria-label={`More actions for ${event.name}`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-xl">
          <DropdownMenuItem className="cursor-pointer rounded-lg" onClick={onOpen}>
            Open dashboard
          </DropdownMenuItem>
          <DropdownMenuItem className="cursor-pointer rounded-lg" onClick={onSettings}>
            Event settings
          </DropdownMenuItem>
          <DropdownMenuItem className="cursor-pointer rounded-lg text-destructive" onClick={onDelete}>
            Delete event
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
