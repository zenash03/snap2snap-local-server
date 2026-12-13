"use client";

import type { ReactNode } from "react";

/**
 * Gives every `.spot-card` inside it the pointer position (--mx / --my),
 * so the card can draw its hover light under the cursor. Children reveal
 * one after another as they scroll in.
 */
export function SpotlightGroup({
  className,
  children,
  stagger = true,
}: {
  className?: string;
  children: ReactNode;
  stagger?: boolean;
}) {
  return (
    <div
      data-reveal-stagger={stagger ? "" : undefined}
      className={className}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const card = (event.target as HTMLElement).closest<HTMLElement>(".spot-card");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        card.style.setProperty("--my", `${event.clientY - rect.top}px`);
      }}
    >
      {children}
    </div>
  );
}
