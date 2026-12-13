import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export type ComparisonRow = {
  feature: string;
  /** One value per plan: true = included, false = not, string = shown as text. */
  values: (boolean | string)[];
};

/** Free vs Premium vs Pro, with ticks that pop in as the table scrolls into view. */
export function PricingComparison({
  plans,
  rows,
  highlight,
}: {
  plans: string[];
  rows: ComparisonRow[];
  /** Plan column to tint. */
  highlight?: string;
}) {
  const highlightIndex = highlight ? plans.indexOf(highlight) : -1;

  return (
    <section aria-labelledby="compare-title" className="mx-auto max-w-5xl px-5 pb-24 sm:px-8 lg:pb-32">
      <div data-reveal className="text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-[var(--highlight)]/30 bg-[var(--highlight)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--highlight)]">
          <span className="size-1.5 rounded-full bg-[var(--highlight)]" />
          Compare plans
        </p>
        <h2 id="compare-title" className="mt-4 text-4xl font-bold tracking-[-0.02em] text-white sm:text-5xl">
          Every feature, <span className="text-[var(--highlight)]">side by side.</span>
        </h2>
      </div>

      <div
        data-reveal
        data-tick-list
        role="table"
        aria-label="Plan comparison"
        className="relative mt-12 overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.03]"
      >
        {/* Tinted column behind the highlighted plan */}
        {highlightIndex >= 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 bg-[var(--highlight)]/[0.07]"
            style={{
              left: `calc(40% + ${highlightIndex} * 20%)`,
              width: "20%",
            }}
          />
        )}

        <div role="row" className="relative grid grid-cols-[40%_20%_20%_20%] border-b border-white/10 bg-black/30 text-sm font-bold text-white">
          <span role="columnheader" className="px-4 py-4 sm:px-6">
            Features
          </span>
          {plans.map((plan, index) => (
            <span
              key={plan}
              role="columnheader"
              className={cn("px-2 py-4 text-center", index === highlightIndex && "text-[var(--highlight)]")}
            >
              {plan}
            </span>
          ))}
        </div>

        {rows.map((row, rowIndex) => (
          <div
            key={row.feature}
            role="row"
            className="relative grid grid-cols-[40%_20%_20%_20%] border-b border-white/[0.06] text-sm transition-colors last:border-b-0 hover:bg-white/[0.04]"
          >
            <span role="rowheader" className="px-4 py-3.5 text-white/80 sm:px-6">
              {row.feature}
            </span>
            {row.values.map((value, index) => (
              <span key={plans[index]} role="cell" className="flex items-center justify-center px-2 py-3.5 text-center">
                {value === true ? (
                  <Check
                    aria-label="Included"
                    className="tick-anim size-5 rounded-full bg-[var(--highlight)] p-0.5 text-[var(--highlight-foreground)]"
                    strokeWidth={3}
                    style={{ ["--i" as string]: rowIndex + index }}
                  />
                ) : value === false ? (
                  <Minus aria-label="Not included" className="size-4 text-white/25" />
                ) : (
                  <span className="tick-anim text-xs font-semibold text-white sm:text-sm" style={{ ["--i" as string]: rowIndex + index }}>
                    {value}
                  </span>
                )}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
