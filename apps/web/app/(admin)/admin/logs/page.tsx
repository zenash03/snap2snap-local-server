"use client";

import { useCallback, useMemo, useState } from "react";
import { formatIsoDate } from "@/lib/admin-format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LogRow = {
  id: string;
  level: "error" | "warn" | "info";
  category: string;
  message: string;
  metadata: string | null;
  eventSlug: string | null;
  clientIp: string | null;
  createdAt: string;
};

type LogsResponse = {
  total: number;
  logs: LogRow[];
};

const PAGE_SIZE = 50;

const levelStyles: Record<LogRow["level"], string> = {
  error: "text-red-600 dark:text-red-400",
  warn: "text-amber-600 dark:text-amber-400",
  info: "text-muted-foreground",
};

export default function AdminSystemLogsPage() {
  const [offset, setOffset] = useState(0);
  const [level, setLevel] = useState<"" | LogRow["level"]>("");
  const [data, setData] = useState<LogsResponse | null>(null);

  const path = useMemo(() => {
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });
    if (level) params.set("level", level);
    return `/admin/system-logs?${params.toString()}`;
  }, [offset, level]);

  const onSuccess = useCallback((result: LogsResponse) => {
    setData(result);
  }, []);

  const loading = useAdminDetailLoad({
    path,
    deps: [path],
    enabled: true,
    onSuccess,
    errorMessage: "Failed to load system logs.",
  });

  const total = data?.total ?? 0;
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">System logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload rate limits, guest upload failures, and unhandled API errors.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          <span className="text-xs text-muted-foreground">Level</span>
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value as "" | LogRow["level"]);
              setOffset(0);
            }}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value="">All</option>
            <option value="error">Error</option>
            <option value="warn">Warn</option>
            <option value="info">Info</option>
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingIndicator label="Loading logs…" className="py-16" />
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Logs could not be loaded.</p>
      ) : data.logs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No log entries yet.</p>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {total} entr{total === 1 ? "y" : "ies"}
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2 font-medium">Time (UTC)</th>
                    <th className="px-4 py-2 font-medium">Level</th>
                    <th className="px-4 py-2 font-medium">Category</th>
                    <th className="px-4 py-2 font-medium">Message</th>
                    <th className="px-4 py-2 font-medium">Event</th>
                    <th className="px-4 py-2 font-medium">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {data.logs.map((row) => (
                    <tr key={row.id} className="border-b align-top last:border-0">
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-xs">
                        {formatIsoDate(row.createdAt.slice(0, 10))}
                        <br />
                        <span className="text-muted-foreground">
                          {row.createdAt.slice(11, 19)}
                        </span>
                      </td>
                      <td className={cn("px-4 py-3 text-xs font-semibold uppercase", levelStyles[row.level])}>
                        {row.level}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{row.category}</td>
                      <td className="px-4 py-3 max-w-md">
                        <p>{row.message}</p>
                        {row.metadata ? (
                          <pre className="mt-1 max-h-24 overflow-auto rounded bg-muted/50 p-2 text-[10px] text-muted-foreground">
                            {row.metadata}
                          </pre>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs">{row.eventSlug ?? "—"}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {row.clientIp ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Page {page} of {pageCount}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset((v) => Math.max(0, v - PAGE_SIZE))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset((v) => v + PAGE_SIZE)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
