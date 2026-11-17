import { formatEventDate } from "@/lib/format-date";

export type EventSchedulePhase = "ongoing" | "upcoming" | "past" | "undated";

export type SchedulableEvent = {
  id: string;
  slug: string;
  name: string;
  eventDate?: string | null;
};

export type OrganizerNotificationItem = {
  id: string;
  kind: "ongoing" | "upcoming" | "moderation";
  title: string;
  body: string;
  href: string;
  at: number;
};

function parseEventLocalDay(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = /^\d{4}-\d{2}-\d{2}/.test(iso)
    ? new Date(`${iso.slice(0, 10)}T12:00:00`)
    : new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfLocalDay(date: Date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999
  );
}

/** True from local midnight on event date through 23:59:59.999 that day. */
export function isEventOngoingAt(
  eventDate: string | null | undefined,
  at = new Date()
): boolean {
  const day = parseEventLocalDay(eventDate ?? null);
  if (!day) return false;
  const t = at.getTime();
  return t >= startOfLocalDay(day).getTime() && t <= endOfLocalDay(day).getTime();
}

export function getEventSchedulePhase(
  eventDate: string | null | undefined,
  at = new Date()
): EventSchedulePhase {
  const day = parseEventLocalDay(eventDate ?? null);
  if (!day) return "undated";

  const now = at.getTime();
  const eventStart = startOfLocalDay(day).getTime();
  const eventEnd = endOfLocalDay(day).getTime();

  if (now >= eventStart && now <= eventEnd) return "ongoing";
  if (now < eventStart) return "upcoming";
  return "past";
}

export function daysUntilEvent(eventDate: string, at = new Date()) {
  const day = parseEventLocalDay(eventDate);
  if (!day) return null;
  const ms = startOfLocalDay(day).getTime() - startOfLocalDay(at).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

export function partitionScheduledEvents<T extends SchedulableEvent>(
  events: T[],
  today = new Date()
): { ongoing: T[]; upcoming: T[] } {
  const ongoing: T[] = [];
  const upcoming: T[] = [];

  for (const event of events) {
    const phase = getEventSchedulePhase(event.eventDate, today);
    if (phase === "ongoing") ongoing.push(event);
    if (phase === "upcoming") upcoming.push(event);
  }

  const byDate = (a: T, b: T) => {
    const da = parseEventLocalDay(a.eventDate ?? null)?.getTime() ?? 0;
    const db = parseEventLocalDay(b.eventDate ?? null)?.getTime() ?? 0;
    return da - db;
  };

  ongoing.sort(byDate);
  upcoming.sort(byDate);

  return { ongoing, upcoming };
}

export function buildOrganizerNotifications(input: {
  events: SchedulableEvent[];
  pendingBySlug?: Record<string, number>;
  today?: Date;
}): OrganizerNotificationItem[] {
  const today = input.today ?? new Date();
  const { ongoing, upcoming } = partitionScheduledEvents(input.events, today);
  const items: OrganizerNotificationItem[] = [];

  for (const event of ongoing) {
    items.push({
      id: `ongoing-${event.id}`,
      kind: "ongoing",
      title: event.name,
      body: "In progress until end of event date",
      href: `/events/${event.slug}`,
      at: startOfLocalDay(today).getTime(),
    });
  }

  for (const event of upcoming) {
    if (!event.eventDate) continue;
    const days = daysUntilEvent(event.eventDate, today);
    const body =
      days === 1
        ? "Starts tomorrow"
        : days != null && days <= 14
          ? `Starts in ${days} days · ${formatEventDate(event.eventDate)}`
          : formatEventDate(event.eventDate);

    items.push({
      id: `upcoming-${event.id}`,
      kind: "upcoming",
      title: event.name,
      body,
      href: `/events/${event.slug}`,
      at: parseEventLocalDay(event.eventDate)?.getTime() ?? 0,
    });
  }

  if (input.pendingBySlug) {
    for (const event of input.events) {
      const pending = input.pendingBySlug[event.slug] ?? 0;
      if (pending <= 0) continue;
      items.push({
        id: `moderation-${event.id}`,
        kind: "moderation",
        title: event.name,
        body:
          pending === 1
            ? "1 upload needs approval"
            : `${pending} uploads need approval`,
        href: `/events/${event.slug}/media`,
        at: Date.now(),
      });
    }
  }

  const kindOrder = { ongoing: 0, moderation: 1, upcoming: 2 };
  return items.sort((a, b) => {
    const order = kindOrder[a.kind] - kindOrder[b.kind];
    if (order !== 0) return order;
    return a.at - b.at;
  });
}