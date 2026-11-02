"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Funnel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DatePreset = "today" | "yesterday" | "7d" | "15d" | "month" | "custom";

export type DateRangeValue = {
  preset: DatePreset;
  from: string;
  to: string;
  fromTime: string;
  toTime: string;
};

const presets: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "15d", label: "Last 15 days" },
  { id: "month", label: "Last Month" },
  { id: "custom", label: "Custom" },
];

const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

function utcToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function formatYmd(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseYmd(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonths(date: Date, count: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
}

function presetDates(id: DatePreset) {
  const today = utcToday();
  if (id === "today") {
    const day = formatYmd(today);
    return { from: day, to: day };
  }
  if (id === "yesterday") {
    const day = formatYmd(addDays(today, -1));
    return { from: day, to: day };
  }
  if (id === "7d") return { from: formatYmd(addDays(today, -6)), to: formatYmd(today) };
  if (id === "15d") return { from: formatYmd(addDays(today, -14)), to: formatYmd(today) };
  if (id === "month") {
    const firstThisMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    return {
      from: formatYmd(addMonths(firstThisMonth, -1)),
      to: formatYmd(addDays(firstThisMonth, -1)),
    };
  }
  return null;
}

export function defaultDateRange(): DateRangeValue {
  const dates = presetDates("7d")!;
  return { preset: "7d", ...dates, fromTime: "00:00", toTime: "23:59" };
}

export function formatDateRangeLabel(value: DateRangeValue) {
  const from = formatDay(value.from);
  const to = formatDay(value.to);
  const fullDay = value.fromTime === "00:00" && value.toTime === "23:59";
  if (fullDay) return from === to ? from : `${from} - ${to}`;
  return `${from}, ${value.fromTime} - ${to}, ${value.toTime}`;
}

function formatDay(value: string) {
  return parseYmd(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatMonth(value: Date) {
  return value.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function clockToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToClock(value: number) {
  const clamped = Math.min(1439, Math.max(0, value));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function rangeIsValid(value: DateRangeValue) {
  if (!value.from || !value.to || value.from > value.to) return false;
  return value.from !== value.to || value.fromTime <= value.toTime;
}

export function AdminDateRangeFilter({
  value,
  onApply,
}: {
  value: DateRangeValue;
  onApply: (value: DateRangeValue) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [month, setMonth] = useState(() => addMonths(parseYmd(value.from), 0));
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const openPanel = () => {
    setDraft(value);
    setAnchor(null);
    setMonth(new Date(Date.UTC(parseYmd(value.from).getUTCFullYear(), parseYmd(value.from).getUTCMonth(), 1)));
    setOpen((current) => !current);
  };

  const choosePreset = (id: DatePreset) => {
    const dates = presetDates(id);
    setAnchor(null);
    if (!dates) {
      setDraft((current) => ({ ...current, preset: "custom" }));
      return;
    }
    setDraft({ preset: id, ...dates, fromTime: "00:00", toTime: "23:59" });
    setMonth(new Date(Date.UTC(parseYmd(dates.from).getUTCFullYear(), parseYmd(dates.from).getUTCMonth(), 1)));
  };

  const pickDay = (day: string) => {
    if (!anchor) {
      setAnchor(day);
      setDraft((current) => ({ ...current, preset: "custom", from: day, to: day }));
      return;
    }
    const from = anchor <= day ? anchor : day;
    const to = anchor <= day ? day : anchor;
    setAnchor(null);
    setDraft((current) => ({ ...current, preset: "custom", from, to }));
  };

  const apply = () => {
    if (!rangeIsValid(draft)) return;
    onApply(draft);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Filter by date"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={openPanel}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border bg-background text-foreground hover:bg-muted sm:size-10"
        >
          <Funnel className="size-4" />
        </button>
        <button
          type="button"
          onClick={openPanel}
          className="truncate text-left text-sm font-medium tabular-nums hover:underline"
        >
          {formatDateRangeLabel(value)}
        </button>
      </div>

      {open ? (
        <div
          id={panelId}
          className="absolute left-0 z-40 mt-2 w-[min(42rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg lg:left-auto lg:right-0"
        >
          <p className="border-b px-4 py-3 text-center text-sm font-medium">
            {formatDateRangeLabel(draft)}
          </p>
          <div className="flex flex-col sm:flex-row">
            <div className="flex gap-1 overflow-x-auto border-b p-2 sm:w-36 sm:flex-col sm:border-r sm:border-b-0">
              {presets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choosePreset(item.id)}
                  className={cn(
                    "shrink-0 rounded-md px-3 py-2 text-left text-sm hover:bg-muted",
                    draft.preset === item.id && "bg-sky-100 font-medium text-sky-800"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1 p-3">
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
                  onClick={() => setMonth((current) => addMonths(current, -1))}
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
                  onClick={() => setMonth((current) => addMonths(current, 1))}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <MonthGrid month={month} from={draft.from} to={draft.to} onPick={pickDay} />
                <MonthGrid
                  month={addMonths(month, 1)}
                  from={draft.from}
                  to={draft.to}
                  onPick={pickDay}
                  className="hidden sm:block"
                />
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t p-3 sm:flex-row sm:items-center">
            <Button type="button" onClick={apply} disabled={!rangeIsValid(draft)} className="rounded-md">
              Apply
            </Button>
            <TimeRange
              fromTime={draft.fromTime}
              toTime={draft.toTime}
              onChange={(fromTime, toTime) =>
                setDraft((current) => ({ ...current, preset: "custom", fromTime, toTime }))
              }
            />
          </div>
          {!rangeIsValid(draft) ? (
            <p className="px-3 pb-3 text-xs text-destructive">Start must be before the end.</p>
          ) : (
            <p className="px-3 pb-3 text-xs text-muted-foreground">Times are UTC.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function MonthGrid({
  month,
  from,
  to,
  onPick,
  className,
}: {
  month: Date;
  from: string;
  to: string;
  onPick: (day: string) => void;
  className?: string;
}) {
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, index) =>
    formatYmd(new Date(Date.UTC(year, monthIndex, index + 1)))
  );

  return (
    <div className={className}>
      <p className="mb-2 text-center text-sm font-medium">{formatMonth(month)}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] text-muted-foreground">
        {weekdays.map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1">
        {Array.from({ length: firstWeekday }, (_, index) => (
          <span key={`pad-${index}`} />
        ))}
        {days.map((day) => {
          const inRange = Boolean(from && to && day >= from && day <= to);
          const endpoint = day === from || day === to;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(day)}
              className={cn(
                "mx-auto flex size-8 items-center justify-center rounded-full text-xs hover:bg-muted",
                inRange && !endpoint && "bg-sky-100 text-sky-900 hover:bg-sky-100",
                endpoint && "bg-sky-500 font-medium text-white hover:bg-sky-500"
              )}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TimeRange({
  fromTime,
  toTime,
  onChange,
}: {
  fromTime: string;
  toTime: string;
  onChange: (fromTime: string, toTime: string) => void;
}) {
  const start = clockToMinutes(fromTime);
  const end = clockToMinutes(toTime);
  const thumb =
    "pointer-events-none absolute inset-0 h-6 w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-sky-500 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-500";

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span className="w-12 text-xs tabular-nums text-muted-foreground">{fromTime}</span>
      <div className="relative h-6 min-w-0 flex-1">
        <div className="absolute top-1/2 right-0 left-0 h-1 -translate-y-1/2 rounded-full bg-muted" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-sky-400"
          style={{ left: `${(start / 1439) * 100}%`, right: `${100 - (end / 1439) * 100}%` }}
        />
        <input
          type="range"
          min={0}
          max={1439}
          value={start}
          aria-label="Start time"
          onChange={(event) => onChange(minutesToClock(Math.min(Number(event.target.value), end)), toTime)}
          className={thumb}
        />
        <input
          type="range"
          min={0}
          max={1439}
          value={end}
          aria-label="End time"
          onChange={(event) => onChange(fromTime, minutesToClock(Math.max(Number(event.target.value), start)))}
          className={thumb}
        />
      </div>
      <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">{toTime}</span>
    </div>
  );
}
