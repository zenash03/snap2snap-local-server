import { cn } from "@/lib/utils";

export type ProcessStep = {
  number: string;
  title: string;
  text: string;
};

export function ProcessStepsStrip({ steps, className }: { steps: ProcessStep[]; className?: string }) {
  return (
    <section className={cn("border-y border-border bg-card/60", className)}>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-14 md:grid-cols-3 lg:px-8">
        {steps.map((step, index) => (
          <div key={step.number} className="relative flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground transition-transform duration-300 hover:scale-110">
              {step.number}
            </div>
            <div>
              <div className="text-base font-bold text-foreground">
                {step.title}
              </div>
              <div className="mt-1 text-sm leading-6 text-muted-foreground">
                {step.text}
              </div>
            </div>
            {index < steps.length - 1 && (
              <span className="absolute -right-4 top-5 hidden text-muted-foreground/50 md:block">
                ···
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
