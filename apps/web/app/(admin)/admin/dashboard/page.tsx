"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatAdminStatsRange,
  formatBucket,
  formatCents,
  formatIsoDate,
  utcDateInputValue,
} from "@/lib/admin-format";
import { cn } from "@/lib/utils";
import { AdminEventTable, type AdminEventRow } from "@/components/admin/event-table";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";

type PresetRange = "7d" | "30d" | "365d";

type Stats = {
  range: PresetRange | null;
  from: string;
  to: string;
  summary: {
    organizerCount: number;
    eventCount: number;
    paidPlanCount: number;
    revenueCents: number;
    plans: { free: number; premium: number; pro: number };
  };
  series: {
    bucket: string;
    organizers: number;
    events: number;
    revenueCents: number;
  }[];
  recentEvents: AdminEventRow[];
};

type RangeMode = PresetRange | "custom";

const presetOptions: { id: RangeMode; label: string }[] = [
  { id: "7d", label: "Last 1 week" },
  { id: "30d", label: "Last 1 month" },
  { id: "365d", label: "Last 1 year" },
  { id: "custom", label: "Custom range" },
];

function defaultCustomDates() {
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  return {
    from: utcDateInputValue(start),
    to: utcDateInputValue(end),
  };
}

function buildStatsPath(mode: RangeMode, from: string, to: string) {
  if (mode === "custom") {
    if (!from || !to || from > to) return null;
    const params = new URLSearchParams({ from, to });
    return `/admin/stats?${params.toString()}`;
  }
  return `/admin/stats?range=${mode}`;
}

export default function AdminDashboardPage() {
  const defaults = useMemo(() => defaultCustomDates(), []);
  const [mode, setMode] = useState<RangeMode>("30d");
  const [customFrom, setCustomFrom] = useState(defaults.from);
  const [customTo, setCustomTo] = useState(defaults.to);
  const debouncedFrom = useDebouncedValue(customFrom, 300);
  const debouncedTo = useDebouncedValue(customTo, 300);
  const [stats, setStats] = useState<Stats | null>(null);

  const statsPath = useMemo(() => {
    if (mode === "custom") {
      return buildStatsPath("custom", debouncedFrom, debouncedTo);
    }
    return buildStatsPath(mode, "", "");
  }, [mode, debouncedFrom, debouncedTo]);

  const onSuccess = useCallback((result: Stats) => {
    setStats(result);
  }, []);

  const loading = useAdminDetailLoad({
    path: statsPath ?? "",
    deps: [],
    enabled: Boolean(statsPath),
    onSuccess,
    errorMessage: "Failed to load admin stats.",
  });

  const rangeLabel = stats
    ? formatAdminStatsRange(stats.from, stats.to)
    : mode === "custom"
      ? customFrom && customTo && customFrom <= customTo
        ? formatAdminStatsRange(customFrom, customTo)
        : "Pick a valid date range"
      : mode === "7d"
        ? "Last 1 week"
        : mode === "365d"
          ? "Last 1 year"
          : "Last 1 month";

  const customInvalid =
    mode === "custom" &&
    Boolean(debouncedFrom && debouncedTo && debouncedFrom > debouncedTo);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-heading text-2xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organizers, plans, and revenue for the selected range.
          </p>
        </div>
        <div className="w-full max-w-md space-y-2 rounded-xl border bg-background p-3 sm:max-w-lg">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Date range
            </p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{rangeLabel}</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="dashboard-range" className="text-xs text-muted-foreground">
              Period
            </Label>
            <select
              id="dashboard-range"
              value={mode}
              onChange={(event) => setMode(event.target.value as RangeMode)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              {presetOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          {mode === "custom" ? (
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
              <label className="grid gap-1">
                <span className="text-xs text-muted-foreground">From</span>
                <Input
                  type="date"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(event) => setCustomFrom(event.target.value)}
                />
              </label>
              <span className="hidden pb-2 text-center text-xs text-muted-foreground sm:block">to</span>
              <label className="grid gap-1">
                <span className="text-xs text-muted-foreground">To</span>
                <Input
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(event) => setCustomTo(event.target.value)}
                />
              </label>
            </div>
          ) : null}
          {customInvalid ? (
            <p className="text-xs text-destructive">Start date must be on or before end date.</p>
          ) : null}
        </div>
      </div>

      {loading ? (
        <LoadingIndicator label="Loading stats…" className="py-16" />
      ) : !statsPath ? (
        <p className="text-sm text-muted-foreground">Choose a valid custom date range.</p>
      ) : !stats ? (
        <p className="text-sm text-muted-foreground">Stats could not be loaded.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Showing {formatIsoDate(stats.from)} through {formatIsoDate(stats.to)} (UTC).
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat title="Organizers" value={String(stats.summary.organizerCount)} detail="New accounts" />
            <Stat title="Events" value={String(stats.summary.eventCount)} detail="Created in this range" />
            <Stat title="Paid plans" value={String(stats.summary.paidPlanCount)} detail="Payments marked paid" />
            <Stat title="Revenue" value={formatCents(stats.summary.revenueCents)} detail="From paid plans" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Plans created</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <PlanCount label="Free" value={stats.summary.plans.free} />
              <PlanCount label="Premium" value={stats.summary.plans.premium} />
              <PlanCount label="Pro" value={stats.summary.plans.pro} />
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Revenue and new organizers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis
                      dataKey="bucket"
                      tickFormatter={formatBucket}
                      tick={{ fontSize: 11 }}
                      minTickGap={24}
                    />
                    <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fontSize: 11 }}
                      tickFormatter={(value) => formatCents(Number(value))}
                    />
                    <Tooltip
                      labelFormatter={(label) => formatBucket(String(label))}
                      formatter={(value, name) =>
                        name === "Revenue"
                          ? [formatCents(Number(value)), name]
                          : [value, name]
                      }
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="organizers"
                      name="Organizers"
                      stroke="#6366f1"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="revenueCents"
                      name="Revenue"
                      stroke="#14b8a6"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recently created plans</CardTitle>
              <CardAction>
                <Link href="/admin/events" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  Show more
                </Link>
              </CardAction>
            </CardHeader>
            <CardContent>
              {stats.recentEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No events yet.</p>
              ) : (
                <AdminEventTable events={stats.recentEvents} />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tabular-nums">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

function PlanCount({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
