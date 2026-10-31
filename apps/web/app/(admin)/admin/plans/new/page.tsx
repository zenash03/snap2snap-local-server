import { PlanForm } from "@/components/admin/plan-form";

export default function NewAdminPlanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl">New plan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Keys stay fixed after creation. Use free, premium, or pro if this price should count toward revenue.
        </p>
      </div>
      <PlanForm />
    </div>
  );
}
