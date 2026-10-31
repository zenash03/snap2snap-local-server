"use client";

import { useEffect, useState } from "react";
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
import { apiFetch, reportApiError } from "@/lib/api";
import { formatBucket, formatCents } from "@/lib/admin-format";
import { cn } from "@/lib/utils";
import { AdminEventTable, type AdminEventRow } from "@/components/admin/event-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingIndicator } from "@/components/loading-indicator";

type Range = "7d" | "30d" | "365d";

type Stats = {
  range: Range;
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

const ranges: { id: Range; label: string }[] = [
  { id: "7d", label: "1 week" },
  { id: "30d", label: "1 month" },
  { id: "365d", label: "1 year" },
];

export default function AdminDashboardPage() {
  const [range, setRange] = useState<Range>("30d");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const result = await apiFetch<Stats>(`/admin/stats?range=${range}`);
        if (!cancelled) setStats(result);
      } catch (err) {
        reportApiError(err, "Failed to load admin stats.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organizers, plans, and revenue for the selected range.
          </p>
        </div>
        <div className="flex gap-2">
          {ranges.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={range === item.id ? "default" : "outline"}
              onClick={() => setRange(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingIndicator label="Loading stats…" className="py-16" />
      ) : !stats ? (
        <p className="text-sm text-muted-foreground">Stats could not be loaded.</p>
      ) : (
        <>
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
