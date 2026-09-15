"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SRC = encodeURI("/images/social proof.webp");
const SPEED = 18;

export function SocialProofPan() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const posRef = useRef(pos);
  const velocityRef = useRef({ x: SPEED, y: SPEED * 0.62 });
  const draggingRef = useRef(false);
  const dragRef = useRef<{
    id: number;
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);

  posRef.current = pos;

  const clamp = useCallback((x: number, y: number) => {
    const viewport = viewportRef.current;
    const image = imageRef.current;
    if (!viewport || !image) return { x: 0, y: 0 };

    const maxX = Math.max(0, (image.clientWidth - viewport.clientWidth) / 2);
    const maxY = Math.max(0, (image.clientHeight - viewport.clientHeight) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
      maxX,
      maxY,
    };
  }, []);

  const moveTo = useCallback(
    (x: number, y: number) => {
      const next = clamp(x, y);
      posRef.current = next;
      setPos({ x: next.x, y: next.y });
      return next;
    },
    [clamp]
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      moveTo(posRef.current.x - event.deltaX, posRef.current.y - event.deltaY);
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [moveTo]);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) return;

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (!draggingRef.current && imageRef.current) {
        const velocity = velocityRef.current;
        const next = clamp(
          posRef.current.x + velocity.x * delta,
          posRef.current.y + velocity.y * delta
        );

        if (next.maxX > 0 && (next.x <= -next.maxX || next.x >= next.maxX)) {
          velocity.x *= -1;
        }
        if (next.maxY > 0 && (next.y <= -next.maxY || next.y >= next.maxY)) {
          velocity.y *= -1;
        }

        posRef.current = next;
        setPos({ x: next.x, y: next.y });
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clamp]);

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-label="Drag to explore brand logos"
      className="relative mt-10 h-48 cursor-grab overflow-hidden touch-none select-none active:cursor-grabbing sm:h-64 [mask-image:radial-gradient(ellipse_at_center,black_52%,transparent_78%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_52%,transparent_78%)]"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        draggingRef.current = true;
        dragRef.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          ox: pos.x,
          oy: pos.y,
        };
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag || drag.id !== event.pointerId) return;
        moveTo(drag.ox + (event.clientX - drag.x), drag.oy + (event.clientY - drag.y));
      }}
      onPointerUp={() => {
        dragRef.current = null;
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        draggingRef.current = false;
      }}
    >
      <img
        ref={imageRef}
        src={SRC}
        alt="Brands and venues using Event Photo"
        draggable={false}
        onLoad={() => moveTo(posRef.current.x, posRef.current.y)}
        className="pointer-events-none absolute left-1/2 top-1/2 w-[220%] max-w-none mix-blend-screen"
        style={{
          transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
        }}
      />
    </div>
  );
}
