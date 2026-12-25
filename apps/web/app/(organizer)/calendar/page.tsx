"use client";

import { useEffect, useState } from "react";
import { reportApiError } from "@/lib/api";
import { fetchOrganizerEvents } from "@/lib/organizer-events";
import { EventCalendar, type CalendarEvent } from "@/components/event-calendar";

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [today, setToday] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchOrganizerEvents<CalendarEvent[]>();
        setEvents(res);
      } catch (err) {
        reportApiError(err, "Failed to load events");
      } finally {
        // "Today" comes from the browser's clock, never the server's.
        setToday(new Date());
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading || !today) {
    return <div className="text-sm text-muted-foreground">Loading calendar…</div>;
  }

  return <EventCalendar events={events} today={today} />;
}
