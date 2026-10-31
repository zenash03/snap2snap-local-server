"use client";

import { ReactNode, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsUpDown, MoreHorizontal, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AdminColumn<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string;
  className?: string;
  hideOnMobile?: boolean;
};

type DataTableProps<T extends { id: string }> = {
  title: string;
  description?: string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  columns: AdminColumn<T>[];
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  loading?: boolean;
  emptyLabel?: string;
  onOpen?: (row: T) => void;
};

export function AdminDataTable<T extends { id: string }>({
  title,
  description,
  search,
  onSearchChange,
  searchPlaceholder = "Search",
  filters,
  columns,
  rows,
  total,
  page,
  pageSize,
  onPageChange,
  loading = false,
  emptyLabel = "No results.",
  onOpen,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selected, setSelected] = useState<string[]>([]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((item) => item.key === sortKey);
    if (!column?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const left = column.sortValue!(a);
      const right = column.sortValue!(b);
      if (left < right) return sortDir === "asc" ? -1 : 1;
      if (left > right) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [columns, rows, sortDir, sortKey]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, page * pageSize + rows.length);
  const allSelected = sortedRows.length > 0 && sortedRows.every((row) => selected.includes(row.id));

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  };

  const toggleAll = () => {
    setSelected(allSelected ? [] : sortedRows.map((row) => row.id));
  };

  const toggleOne = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const exportRows = () => {
    const source =
      selected.length > 0 ? sortedRows.filter((row) => selected.includes(row.id)) : sortedRows;
    const header = columns.map((column) => column.header);
    const lines = source.map((row) =>
      columns
        .map((column) => csvCell(column.exportValue?.(row) ?? ""))
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${title.toLowerCase().replace(/\s+/g, "-")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="overflow-hidden rounded-xl border bg-background">
      <div className="flex flex-col gap-3 border-b px-4 py-4 sm:px-5">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          {description ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 pl-8"
              />
            </div>
            {filters}
          </div>
          <Button variant="outline" className="h-9 self-start" onClick={exportRows}>
            Export
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all rows on this page"
                />
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn("px-3 py-3 font-medium", column.hideOnMobile && "hidden md:table-cell", column.className)}
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1"
                    onClick={() => column.sortValue && toggleSort(column.key)}
                  >
                    {column.header}
                    {column.sortValue ? <ChevronsUpDown className="size-3.5" /> : null}
                  </button>
                </th>
              ))}
              <th className="px-3 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length + 2} className="px-3 py-10 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : sortedRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 2} className="px-3 py-10 text-center text-muted-foreground">
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => (
                <tr key={row.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                      aria-label="Select row"
                    />
                  </td>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn("px-3 py-3 align-middle", column.hideOnMobile && "hidden md:table-cell", column.className)}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                  <td className="px-3 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"
                        aria-label="Row actions"
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem disabled={!onOpen} onClick={() => onOpen?.(row)}>
                          View details
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          Showing {from}-{to} of {total}
        </p>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page === 0}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          {pageNumbers(page + 1, pageCount).map((number) => (
            <Button
              key={number}
              variant={number === page + 1 ? "default" : "outline"}
              size="icon-sm"
              onClick={() => onPageChange(number - 1)}
            >
              {number}
            </Button>
          ))}
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page + 1 >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </section>
  );
}

function pageNumbers(page: number, pageCount: number) {
  const start = Math.max(1, Math.min(page - 2, pageCount - 4));
  const end = Math.min(pageCount, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function planClass(plan: string) {
  if (plan === "pro") return "font-medium text-fuchsia-600";
  if (plan === "premium") return "font-medium text-violet-600";
  return "font-medium text-sky-600";
}

export function paymentClass(status: string) {
  if (status === "paid") return "font-medium text-emerald-600";
  if (status === "failed" || status === "refunded") return "font-medium text-rose-600";
  if (status === "pending") return "font-medium text-amber-600";
  return "text-muted-foreground";
}
