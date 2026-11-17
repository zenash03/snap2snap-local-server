"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Broadcast,
  CalendarBlank,
  Images,
} from "@phosphor-icons/react";
import {
  buildOrganizerNotifications,
  type OrganizerNotificationItem,
} from "@/lib/event-schedule";
import { fetchOrganizerDashboardAnalytics } from "@/lib/organizer-dashboard-analytics";
import { fetchOrganizerEvents } from "@/lib/organizer-events";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type AnalyticsEvent = {
  slug: string;
  pendingMediaCount: number;
};

type NotificationTab = "live" | "notifications";

function formatNotificationWhen(item: OrganizerNotificationItem): string {
  if (item.kind === "ongoing") return "Live now";
  if (item.kind === "moderation") return "Needs review";
  const at = new Date(item.at);
  if (Number.isNaN(at.getTime())) return "";
  return at.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function notificationIcon(item: OrganizerNotificationItem) {
  switch (item.kind) {
    case "ongoing":
      return <Broadcast className="size-4" weight="fill" />;
    case "moderation":
      return <Images className="size-4" weight="duotone" />;
    default:
      return <CalendarBlank className="size-4" weight="duotone" />;
  }
}

function iconTone(item: OrganizerNotificationItem) {
  switch (item.kind) {
    case "ongoing":
      return "bg-primary/15 text-primary";
    case "moderation":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function rowEmphasis(item: OrganizerNotificationItem, tab: NotificationTab) {
  if (tab === "live" && item.kind === "ongoing") {
    return { tint: true, dot: true };
  }
  if (tab === "notifications" && item.kind === "moderation") {
    return { tint: true, dot: true };
  }
  return { tint: false, dot: false };
}

function NotificationRow({
  item,
  tab,
  onSelect,
}: {
  item: OrganizerNotificationItem;
  tab: NotificationTab;
  onSelect: () => void;
}) {
  const { tint, dot } = rowEmphasis(item, tab);

  return (
    <button
      type="button"
      className={cn(
        "flex w-full gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
        tint && "bg-primary/8"
      )}
      onClick={onSelect}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          iconTone(item)
        )}
      >
        {notificationIcon(item)}
      </span>
      <span className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          <span className="font-semibold text-foreground">{item.title}</span>{" "}
          <span className="font-normal text-muted-foreground">{item.body}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatNotificationWhen(item)}
        </p>
      </span>
      {dot ? (
        <span
          className="mt-2 size-2 shrink-0 rounded-full bg-primary"
          aria-hidden
        />
      ) : (
        <span className="mt-2 size-2 shrink-0" aria-hidden />
      )}
    </button>
  );
}

export function OrganizerNotifications() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<NotificationTab>("live");
  const [items, setItems] = useState<OrganizerNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [events, analytics] = await Promise.all([
          fetchOrganizerEvents<
            Array<{ id: string; slug: string; name: string; eventDate?: string | null }>
          >(),
          fetchOrganizerDashboardAnalytics().catch(() => ({
            events: [] as AnalyticsEvent[],
            summary: {
              eventCount: 0,
              mediaCount: 0,
              contributorCount: 0,
              pendingMediaCount: 0,
              approvedMediaCount: 0,
              rejectedMediaCount: 0,
            },
            activity: [],
          })),
        ]);

        if (cancelled) return;

        const pendingBySlug: Record<string, number> = {};
        for (const row of analytics.events ?? []) {
          if (row.pendingMediaCount > 0) {
            pendingBySlug[row.slug] = row.pendingMediaCount;
          }
        }

        setItems(
          buildOrganizerNotifications({
            events,
            pendingBySlug,
          })
        );
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const liveItems = useMemo(
    () => items.filter((item) => item.kind === "ongoing"),
    [items]
  );
  const notificationItems = useMemo(
    () => items.filter((item) => item.kind !== "ongoing"),
    [items]
  );
  const visibleItems = tab === "live" ? liveItems : notificationItems;
  const count = items.length;
  const notificationCount = notificationItems.length;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "icon-sm" }),
          "relative shrink-0 rounded-full"
        )}
        aria-label={count > 0 ? `${count} notifications` : "Notifications"}
      >
        <Bell className="size-4" weight="regular" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-[min(100vw-2rem,22.5rem)] rounded-2xl border-border/80 p-0 shadow-lg"
      >
        <div className="space-y-3 p-4 pb-2">
          <h2 className="text-base font-semibold text-foreground">Notifications</h2>
          <div
            className="flex rounded-full bg-muted p-1"
            role="tablist"
            aria-label="Notification filters"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "live"}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium text-muted-foreground transition",
                tab === "live" && "bg-background text-foreground shadow-sm"
              )}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setTab("live")}
            >
              Live
              {liveItems.length > 0 ? (
                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                  {liveItems.length > 9 ? "9+" : liveItems.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "notifications"}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium text-muted-foreground transition",
                tab === "notifications" &&
                  "bg-background text-foreground shadow-sm"
              )}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setTab("notifications")}
            >
              Notifications
              {notificationCount > 0 ? (
                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                  {notificationCount > 9 ? "9+" : notificationCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="max-h-80 space-y-0.5 overflow-y-auto px-2 pb-3">
          {loading ? (
            <div className="px-2 py-8 text-center text-sm text-muted-foreground">
              Loading…
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="px-2 py-8 text-center text-sm text-muted-foreground">
              {tab === "live"
                ? "No events are live right now."
                : "You're all caught up."}
            </div>
          ) : (
            visibleItems.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                tab={tab}
                onSelect={() => {
                  setOpen(false);
                  router.push(item.href);
                }}
              />
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}