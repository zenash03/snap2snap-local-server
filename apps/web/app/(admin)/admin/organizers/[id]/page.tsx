"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";
import { formatStorageSize, formatWhen, organizerLabel } from "@/lib/admin-format";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  AdminDataTable,
  paymentClass,
  planClass,
  type AdminColumn,
} from "@/components/admin/data-table";

type EventRow = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  paymentStatus: string;
  createdAt: string;
  bytes: number;
  photoCount: number;
  videoCount: number;
  contributorCount: number;
};

type OrganizerDetail = {
  organizer: {
    id: string;
    email: string;
    name: string | null;
    createdAt: string;
  };
  usage: {
    bytes: number;
    photoCount: number;
    videoCount: number;
    eventCount: number;
  };
  events: EventRow[];
};

const PAGE_SIZE = 10;

export default function AdminOrganizerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<OrganizerDetail | null>(null);
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");
  const [page, setPage] = useState(0);

  const onSuccess = useCallback((result: OrganizerDetail) => {
    setDetail(result);
  }, []);

  const loading = useAdminDetailLoad({
    path: `/admin/organizers/${params.id}`,
    deps: [params.id],
    onSuccess,
    errorMessage: "Failed to load this organizer.",
  });

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (detail?.events ?? []).filter((event) => {
      const matchesTerm =
        !term ||
        event.name.toLowerCase().includes(term) ||
        event.slug.toLowerCase().includes(term);
      const matchesPlan = plan === "all" || event.plan === plan;
      return matchesTerm && matchesPlan;
    });
  }, [detail?.events, plan, query]);

  const pageRows = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const mediaTotal = (detail?.usage.photoCount ?? 0) + (detail?.usage.videoCount ?? 0);

  const columns: AdminColumn<EventRow>[] = [
    {
      key: "name",
      header: "Event",
      sortValue: (row) => row.name.toLowerCase(),
      exportValue: (row) => row.name,
      cell: (row) => (
        <button
          type="button"
          className="text-left font-medium hover:underline"
          onClick={() => router.push(`/admin/events/${row.id}`)}
        >
          {row.name}
          <span className="block text-xs font-normal text-muted-foreground">{row.slug}</span>
        </button>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      sortValue: (row) => row.plan,
      exportValue: (row) => row.plan,
      cell: (row) => <span className={cn("capitalize", planClass(row.plan))}>{row.plan}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      hideOnMobile: true,
      sortValue: (row) => row.paymentStatus,
      exportValue: (row) => row.paymentStatus,
      cell: (row) => (
        <span className={cn("capitalize", paymentClass(row.paymentStatus))}>{row.paymentStatus}</span>
      ),
    },
    {
      key: "media",
      header: "Media",
      sortValue: (row) => row.photoCount + row.videoCount,
      exportValue: (row) => String(row.photoCount + row.videoCount),
      cell: (row) => row.photoCount + row.videoCount,
    },
    {
      key: "storage",
      header: "Storage",
      sortValue: (row) => row.bytes,
      exportValue: (row) => formatStorageSize(row.bytes),
      cell: (row) => formatStorageSize(row.bytes),
    },
    {
      key: "guests",
      header: "Guests",
      hideOnMobile: true,
      sortValue: (row) => row.contributorCount,
      exportValue: (row) => String(row.contributorCount),
      cell: (row) => row.contributorCount,
    },
    {
      key: "created",
      header: "Created",
      hideOnMobile: true,
      sortValue: (row) => row.createdAt,
      exportValue: (row) => formatWhen(row.createdAt),
      cell: (row) => formatWhen(row.createdAt),
    },
  ];

  return (
    <div className="space-y-4">
      <Link href="/admin/organizers" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
        Back to organizers
      </Link>
      <AdminDataTable
        title={detail ? organizerLabel(detail.organizer.name, detail.organizer.email) : "Organizer"}
        description={
          detail
            ? `${detail.organizer.email} · ${detail.usage.eventCount} events · ${mediaTotal} uploads · ${formatStorageSize(detail.usage.bytes)} used`
            : "Events created by this organizer."
        }
        search={query}
        onSearchChange={(value) => {
          setQuery(value);
          setPage(0);
        }}
        searchPlaceholder="Search event"
        filters={
          <select
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value);
              setPage(0);
            }}
            className="h-9 rounded-md border bg-background px-2 text-xs"
            aria-label="Filter by plan"
          >
            <option value="all">All plans</option>
            <option value="free">Free</option>
            <option value="premium">Premium</option>
            <option value="pro">Pro</option>
          </select>
        }
        columns={columns}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        loading={loading}
        emptyLabel="This organizer has no events."
        onOpen={(row) => router.push(`/admin/events/${row.id}`)}
      />
    </div>
  );
}
