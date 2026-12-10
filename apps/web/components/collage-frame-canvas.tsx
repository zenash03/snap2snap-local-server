"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cellRects, collageLayout, photoArea } from "@/lib/collage";
import {
  drawFrameOver,
  drawFrameUnder,
  type FrameDesignId,
  type FrameDrawInput,
  type FrameFonts,
  type FramePalette,
} from "@/lib/collage-frames";

/**
 * Paints `draw` (in canvas-pixel coordinates, scaled by `scale`) into a
 * crisp, devicePixelRatio-sized canvas. Repaints when `signature` changes and
 * once more after web fonts finish loading.
 */
function useCanvasPaint(
  cssWidth: number,
  cssHeight: number,
  scale: number,
  signature: string,
  draw: (ctx: CanvasRenderingContext2D) => void
) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      const canvas = ref.current;
      if (!canvas || cancelled || cssWidth <= 0 || cssHeight <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      drawRef.current(ctx);
    };
    paint();
    void document.fonts?.ready.then(paint);
    return () => {
      cancelled = true;
    };
  }, [cssWidth, cssHeight, scale, signature]);

  return ref;
}

/** One pass of a themed frame over the collage preview. */
export function CollageFrameLayer({
  pass,
  input,
  scale,
}: {
  pass: "under" | "over";
  input: FrameDrawInput;
  scale: number;
}) {
  const ref = useCanvasPaint(
    input.width * scale,
    input.height * scale,
    scale,
    `${pass}|${JSON.stringify(input)}`,
    (ctx) => (pass === "under" ? drawFrameUnder : drawFrameOver)(ctx, input)
  );
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

const THUMB_W = 1080;
const THUMB_H = 1920;
const THUMB_LAYOUT = collageLayout("big-top");

/** A small story-sized preview of a frame design, for the frame picker. */
export function CollageFrameThumb({
  id,
  palette,
  fonts,
  title,
  subtitle,
  tagline,
  width = 56,
}: {
  id: FrameDesignId;
  palette: FramePalette;
  fonts: FrameFonts;
  title: string;
  subtitle?: string;
  tagline?: string;
  width?: number;
}) {
  const height = Math.round((width * THUMB_H) / THUMB_W);
  const geometry = { width: THUMB_W, height: THUMB_H, layout: THUMB_LAYOUT, spacing: 24, frameStyle: id };
  const input: FrameDrawInput = {
    id,
    width: THUMB_W,
    height: THUMB_H,
    palette,
    fonts,
    text: { title, subtitle },
    area: photoArea(geometry),
    tagline,
  };
  const ref = useCanvasPaint(width, height, width / THUMB_W, JSON.stringify(input), (ctx) => {
    drawFrameUnder(ctx, input);
    ctx.fillStyle = "#9CA3AF";
    for (const rect of cellRects(geometry)) ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    drawFrameOver(ctx, input);
  });
  return <canvas ref={ref} aria-hidden className="block rounded-md" style={{ width, height }} />;
}
