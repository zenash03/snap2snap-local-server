"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, reportApiError } from "@/lib/api";
import { formatCents, formatWhen } from "@/lib/admin-format";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LoadingIndicator } from "@/components/loading-indicator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type PlanRow = {
  id: string;
  key: string;
  name: string;
  priceCents: number;
  billingNote: string;
  active: boolean;
  updatedAt: string;
};

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await apiFetch<{ plans: PlanRow[] }>("/admin/plans");
        if (!cancelled) setPlans(result.plans);
      } catch (err) {
        reportApiError(err, "Failed to load plans.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Plans</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pricing catalog shown to organizers and on the public pricing API.
          </p>
        </div>
        <Link href="/admin/plans/new" className={cn(buttonVariants())}>
          New plan
        </Link>
      </div>
      {loading ? (
        <LoadingIndicator label="Loading plans…" className="py-16" />
      ) : plans.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No pricing plans are stored yet. Create one to edit it here.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((plan) => (
              <TableRow key={plan.id}>
                <TableCell>
                  <div className="font-medium">{plan.name}</div>
                  <div className="text-muted-foreground">{plan.key}</div>
                </TableCell>
                <TableCell>
                  <div>{formatCents(plan.priceCents)}</div>
                  <div className="text-muted-foreground">{plan.billingNote}</div>
                </TableCell>
                <TableCell>{plan.active ? "Active" : "Hidden"}</TableCell>
                <TableCell>{formatWhen(plan.updatedAt)}</TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`/admin/plans/${plan.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Edit
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
