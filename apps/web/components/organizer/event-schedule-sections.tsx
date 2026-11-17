"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Radio } from "lucide-react";
import { formatEventDate } from "@/lib/format-date";
import { daysUntilEvent, type SchedulableEvent } from "@/lib/event-schedule";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function EventScheduleList({
  events,
  variant,
  today,
  emptyLabel,
}: {
  events: SchedulableEvent[];
  variant: "ongoing" | "upcoming";
  today: Date;
  emptyLabel: string;
}) {
  const router = useRouter();

  if (events.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
        {emptyLabel}
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {events.map((event) => {
        const days =
          variant === "upcoming" && event.eventDate
            ? daysUntilEvent(event.eventDate, today)
            : null;

        return (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => router.push(`/events/${event.slug}`)}
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-xl border border-border/70 px-3 py-2.5 text-left transition-colors hover:bg-muted/40",
                variant === "ongoing" && "border-primary/40 bg-primary/5"
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{event.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {event.eventDate
                    ? formatEventDate(event.eventDate)
                    : "No date set"}
                </span>
              </span>
              {variant === "ongoing" ? (
                <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  Live
                </span>
              ) : days != null ? (
                <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                  {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days}d`}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function EventScheduleCards({
  ongoing,
  upcoming,
  today,
  className,
}: {
  ongoing: SchedulableEvent[];
  upcoming: SchedulableEvent[];
  today: Date;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2", className)}>
      <Card className="min-w-0">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Radio className="h-4 w-4 text-primary" aria-hidden />
            Ongoing events
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            From the start of the event date through the end of that day
          </p>
        </CardHeader>
        <CardContent>
          <EventScheduleList
            events={ongoing}
            variant="ongoing"
            today={today}
                emptyLabel="No events are in progress today."
          />
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
                Upcoming events
              </CardTitle>
              <p className="text-xs text-muted-foreground">Future dates on your calendar</p>
            </div>
            <Button variant="ghost" size="sm" className="h-8 shrink-0 px-2" asChild>
              <Link href="/calendar">Calendar</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <EventScheduleList
            events={upcoming.slice(0, 6)}
            variant="upcoming"
            today={today}
            emptyLabel="No upcoming events with dates yet."
          />
          {upcoming.length > 6 && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              +{upcoming.length - 6} more on the calendar
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function EventScheduleAside({
  ongoing,
  upcoming,
  today,
}: {
  ongoing: SchedulableEvent[];
  upcoming: SchedulableEvent[];
  today: Date;
}) {
  return (
    <>
      <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Radio className="h-4 w-4 text-primary" aria-hidden />
          Ongoing
        </h3>
        <div className="mt-3">
          <EventScheduleList
            events={ongoing}
            variant="ongoing"
            today={today}
            emptyLabel="Nothing in progress today."
          />
        </div>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
          Upcoming
        </h3>
        <div className="mt-3">
          <EventScheduleList
            events={upcoming.slice(0, 5)}
            variant="upcoming"
            today={today}
            emptyLabel="No future events yet."
          />
        </div>
      </section>
    </>
  );
}