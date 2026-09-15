"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function LivingMockup({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) return;

    let frame = 0;
    let currentX = 0;
    let currentY = 0;

    const tick = (now: number) => {
      const t = now / 1000;
      const idleX = Math.sin(t * 0.55) * 5;
      const idleY = Math.cos(t * 0.4) * 7;
      const targetX = idleX + pointerRef.current.y * (pointerRef.current.active ? 11 : 0);
      const targetY = idleY + pointerRef.current.x * (pointerRef.current.active ? 14 : 0);

      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      if (cardRef.current) {
        cardRef.current.style.transform = `rotateX(${currentX}deg) rotateY(${currentY}deg) translateZ(18px)`;
      }
      if (shineRef.current) {
        const px = 50 + currentY * 2.2;
        const py = 50 - currentX * 2.2;
        shineRef.current.style.background = `radial-gradient(circle at ${px}% ${py}%, rgba(255,255,255,0.28), transparent 42%)`;
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: (event.clientX - bounds.left) / bounds.width - 0.5,
      y: (event.clientY - bounds.top) / bounds.height - 0.5,
      active: true,
    };
  };

  return (
    <div
      className={cn("relative isolate w-full", className)}
      style={{ perspective: 1400 }}
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <div className="pointer-events-none absolute inset-6 rounded-[2rem] bg-primary/25 blur-3xl" />

      <div
        ref={cardRef}
        className="relative will-change-transform"
        style={{ transformStyle: "preserve-3d" }}
      >
        <img
          src={encodeURI(src)}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute inset-0 h-full w-full rounded-[1.75rem] object-contain opacity-50 blur-md"
          style={{ transform: "translateZ(-48px) scale(1.06)" }}
        />

        <div
          className="relative overflow-hidden rounded-[1.75rem] border border-white/20 shadow-[0_28px_60px_-20px_rgba(15,23,42,0.55)]"
          style={{ transform: "translateZ(28px)" }}
        >
          <img
            src={encodeURI(src)}
            alt={alt}
            draggable={false}
            className="living-mockup-image block h-auto w-full"
          />
          <div
            ref={shineRef}
            className="pointer-events-none absolute inset-0 mix-blend-soft-light"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/20" />
        </div>
      </div>
    </div>
  );
}
