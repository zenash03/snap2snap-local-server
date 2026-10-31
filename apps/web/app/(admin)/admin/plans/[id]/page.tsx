"use client";

import { useParams } from "next/navigation";
import { PlanForm } from "@/components/admin/plan-form";

export default function EditAdminPlanPage() {
  const params = useParams<{ id: string }>();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl">Edit plan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Price changes apply to the catalog and to revenue totals for matching plan keys.
        </p>
      </div>
      <PlanForm planId={params.id} />
    </div>
  );
}
