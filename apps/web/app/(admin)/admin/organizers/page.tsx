"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { organizerLabel } from "@/lib/admin-format";
import { AdminDataTable, type AdminColumn } from "@/components/admin/data-table";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useAdminPagedListLoad } from "@/lib/use-admin-list-load";

type OrganizerRow = {
  id: string;
  email: string;
  name: string | null;
  eventCount: number;
};

const PAGE_SIZE = 10;

export default function AdminOrganizersPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<OrganizerRow[]>([]);
  const [total, setTotal] = useState(0);

  const onSuccess = useCallback((result: { organizers: OrganizerRow[]; total: number }) => {
    setRows(result.organizers);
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
      return `/admin/organizers?${params.toString()}`;
    },
    deps: [],
    onSuccess,
    errorMessage: "Failed to load organizers.",
  });

  const columns: AdminColumn<OrganizerRow>[] = [
    {
      key: "name",
      header: "Name",
      sortValue: (row) => organizerLabel(row.name, row.email).toLowerCase(),
      exportValue: (row) => organizerLabel(row.name, row.email),
      cell: (row) => (
        <button
          type="button"
          className="font-medium text-foreground hover:underline"
          onClick={() => router.push(`/admin/organizers/${row.id}`)}
        >
          {organizerLabel(row.name, row.email)}
        </button>
      ),
    },
    {
      key: "email",
      header: "Email",
      sortValue: (row) => row.email,
      exportValue: (row) => row.email,
      cell: (row) => row.email,
    },
    {
      key: "events",
      header: "Events",
      sortValue: (row) => row.eventCount,
      exportValue: (row) => String(row.eventCount),
      cell: (row) => row.eventCount,
    },
  ];

  return (
    <AdminDataTable
      title="Organizers"
      description="Accounts that create events and collect guest uploads."
      search={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search organizer"
      columns={columns}
      rows={rows}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      loading={loading}
      emptyLabel="No organizers match that search."
      onOpen={(row) => router.push(`/admin/organizers/${row.id}`)}
    />
  );
}
