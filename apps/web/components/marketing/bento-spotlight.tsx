"use client";

import type { ReactNode } from "react";

/**
 * Tracks the pointer over a bento grid and hands each tile its position
 * (--mx / --my), so tiles can draw a soft spotlight under the cursor.
 */
export function BentoSpotlight({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      data-reveal-stagger
      className={className}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const tile = (event.target as HTMLElement).closest<HTMLElement>("[data-tile]");
        if (!tile) return;
        const rect = tile.getBoundingClientRect();
        tile.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        tile.style.setProperty("--my", `${event.clientY - rect.top}px`);
      }}
    >
      {children}
    </div>
  );
}
