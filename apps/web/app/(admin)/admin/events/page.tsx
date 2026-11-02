"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { formatStorageSize, formatWhen, organizerLabel } from "@/lib/admin-format";
import {
  AdminDataTable,
  paymentClass,
  planClass,
  type AdminColumn,
} from "@/components/admin/data-table";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useAdminPagedListLoad } from "@/lib/use-admin-list-load";

type EventRow = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  paymentStatus: string;
  createdAt: string;
  organizerId: string;
  organizerName: string | null;
  organizerEmail: string;
  mediaCount: number;
  bytes: number;
  contributorCount: number;
};

const PAGE_SIZE = 10;

export default function AdminEventsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [plan, setPlan] = useState("");
  const [payment, setPayment] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<EventRow[]>([]);
  const [total, setTotal] = useState(0);

  const onSuccess = useCallback((result: { events: EventRow[]; total: number }) => {
    setRows(result.events);
    setTotal(result.total);
  }, []);

  const loading = useAdminPagedListLoad({
    debouncedQuery,
    page,
    setPage,
    buildPath: (currentPage) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(currentPage * PAGE_SIZE),
      });
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
      if (plan) params.set("plan", plan);
      if (payment) params.set("payment", payment);
      return `/admin/events?${params.toString()}`;
    },
    deps: [plan, payment],
    onSuccess,
    errorMessage: "Failed to load events.",
  });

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
      key: "organizer",
      header: "Organizer",
      sortValue: (row) => organizerLabel(row.organizerName, row.organizerEmail).toLowerCase(),
      exportValue: (row) => organizerLabel(row.organizerName, row.organizerEmail),
      cell: (row) => (
        <button
          type="button"
          className="hover:underline"
          onClick={() => router.push(`/admin/organizers/${row.organizerId}`)}
        >
          {organizerLabel(row.organizerName, row.organizerEmail)}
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
      key: "media",
      header: "Media",
      sortValue: (row) => row.mediaCount,
      exportValue: (row) => String(row.mediaCount),
      cell: (row) => row.mediaCount,
    },
    {
      key: "storage",
      header: "Storage",
      hideOnMobile: true,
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
      key: "created",
      header: "Created",
      hideOnMobile: true,
      sortValue: (row) => row.createdAt,
      exportValue: (row) => formatWhen(row.createdAt),
      cell: (row) => formatWhen(row.createdAt),
    },
  ];

  return (
    <AdminDataTable
      title="Events"
      description="Every event, its plan, uploads, and storage."
      search={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search event"
      filters={
        <>
          <select
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value);
              setPage(0);
            }}
            className="h-9 rounded-md border bg-background px-2 text-xs"
            aria-label="Filter by plan"
          >
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="premium">Premium</option>
            <option value="pro">Pro</option>
          </select>
          <select
            value={payment}
            onChange={(event) => {
              setPayment(event.target.value);
              setPage(0);
            }}
            className="h-9 rounded-md border bg-background px-2 text-xs"
            aria-label="Filter by payment"
          >
            <option value="">All payments</option>
            <option value="free">Free</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </>
      }
      columns={columns}
      rows={rows}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      loading={loading}
      emptyLabel="No events match that search."
      onOpen={(row) => router.push(`/admin/events/${row.id}`)}
    />
  );
}
