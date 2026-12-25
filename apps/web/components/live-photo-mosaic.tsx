"use client";

import { useLatestRef } from "@/lib/use-latest-ref";
import { useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import type { SlideshowMedia } from "@/components/event-slideshow-overlay";
import { preloadStill, wallStillUrl } from "@/lib/wall-still";

type MosaicCell = {
  key: number;
  colSpan: number;
  rowSpan: number;
  mediaId: string;
  nextMediaId: string | null;
  flipping: boolean;
  enlarge: boolean;
  intervalMs: number;
};

type MosaicLayout = {
  cols: number;
  rows: number;
  gap: number;
  cells: { colSpan: number; rowSpan: number }[];
};

let cellKey = 0;

function nextCellKey() {
  cellKey += 1;
  return cellKey;
}

function buildMosaic(width: number, height: number): MosaicLayout {
  const gap = Math.round(Math.min(14, Math.max(8, width * 0.008)));
  let cols = 2;
  if (width >= 700) cols = 3;
  if (width >= 1100) cols = 4;
  if (width >= 1500) cols = 5;
  const cellW = (width - gap * (cols + 1)) / cols;
  const rows = Math.max(2, Math.min(5, Math.round((height - gap) / (cellW * 0.72 + gap))));
  const grid = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const cells: { colSpan: number; rowSpan: number }[] = [];
  const wideBudget = Math.max(1, Math.floor((cols * rows) / 6));
  let wides = 0;

  const fits = (col: number, row: number, colSpan: number, rowSpan: number) => {
    if (col + colSpan > cols || row + rowSpan > rows) return false;
    for (let y = row; y < row + rowSpan; y += 1) {
      for (let x = col; x < col + colSpan; x += 1) {
        if (grid[y][x]) return false;
      }
    }
    return true;
  };
  const take = (col: number, row: number, colSpan: number, rowSpan: number) => {
    for (let y = row; y < row + rowSpan; y += 1) {
      for (let x = col; x < col + colSpan; x += 1) grid[y][x] = true;
    }
    cells.push({ colSpan, rowSpan });
  };

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (grid[row][col]) continue;
      const wantWide = wides < wideBudget && (row + col) % 3 === 0 && fits(col, row, 2, 1);
      if (wantWide) {
        take(col, row, 2, 1);
        wides += 1;
      } else if (fits(col, row, 1, 1)) {
        take(col, row, 1, 1);
      }
    }
  }

  return { cols, rows, gap, cells };
}

function assignMedia(pool: SlideshowMedia[], count: number) {
  if (pool.length === 0) return [];
  if (pool.length >= count) {
    const copy = [...pool];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy.slice(0, count).map((item) => item.id);
  }
  return Array.from({ length: count }, (_, index) => pool[index % pool.length].id);
}

function pickMedia(pool: SlideshowMedia[], avoid: Set<string>, currentId: string) {
  const hidden = pool.filter((item) => item.id !== currentId && !avoid.has(item.id));
  const other = hidden.length > 0 ? hidden : pool.filter((item) => item.id !== currentId);
  const choices = other.length > 0 ? other : pool;
  return choices[Math.floor(Math.random() * choices.length)];
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return reduced;
}

function MosaicPhoto({ item, priority }: { item: SlideshowMedia; priority?: boolean }) {
  const still = wallStillUrl(item);
  if (!still && item.type === "video") {
    return (
      <video src={item.url} className="size-full object-cover" muted playsInline loop autoPlay />
    );
  }
  return (
    <img
      src={still || item.url}
      alt={item.guestName ?? item.caption ?? ""}
      className="size-full object-cover"
      draggable={false}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
    />
  );
}

export function LivePhotoMosaic({
  media,
  paused,
}: {
  media: SlideshowMedia[];
  paused: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const mediaRef = useLatestRef(media);
  const pausedRef = useLatestRef(paused);
  const reducedRef = useLatestRef(reduced);
  const cellsRef = useRef<MosaicCell[]>([]);
  const knownRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<number, number>>(new Map());
  const [layout, setLayout] = useState<MosaicLayout | null>(null);
  const [cells, setCells] = useState<MosaicCell[]>([]);
  useLayoutEffect(() => {
    cellsRef.current = cells;
  });

  const clearTimers = () => {
    for (const timer of timersRef.current.values()) window.clearTimeout(timer);
    timersRef.current.clear();
  };

  const arm = (key: number, delay: number) => {
    const existing = timersRef.current.get(key);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      timersRef.current.delete(key);
      void startFlip(key);
    }, delay);
    timersRef.current.set(key, timer);
  };

  async function startFlip(key: number) {
    if (pausedRef.current || reducedRef.current) return;
    const cell = cellsRef.current.find((item) => item.key === key);
    const pool = mediaRef.current;
    if (!cell || pool.length <= 1) {
      if (cell) arm(key, cell.intervalMs);
      return;
    }
    if (cell.flipping || cell.enlarge) {
      arm(key, 800);
      return;
    }
    const visible = new Set(cellsRef.current.map((item) => item.mediaId));
    const next = pickMedia(pool, visible, cell.mediaId);
    await preloadStill(wallStillUrl(next));
    if (pausedRef.current || reducedRef.current) return;
    setCells((prev) =>
      prev.map((item) =>
        item.key === key && !item.enlarge
          ? { ...item, nextMediaId: next.id, flipping: true }
          : item
      )
    );
  }

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const apply = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const next = buildMosaic(rect.width, rect.height);
      setLayout((prev) => {
        if (
          prev &&
          prev.cols === next.cols &&
          prev.rows === next.rows &&
          prev.cells.length === next.cells.length &&
          prev.gap === next.gap
        ) {
          return prev;
        }
        return next;
      });
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!layout) return;
    const pool = mediaRef.current;
    clearTimers();
    if (pool.length === 0) {
      setCells([]);
      return;
    }
    const ids = assignMedia(pool, layout.cells.length);
    const next = layout.cells.map((cell, index) => ({
      key: nextCellKey(),
      colSpan: cell.colSpan,
      rowSpan: cell.rowSpan,
      mediaId: ids[index] ?? pool[0].id,
      nextMediaId: null,
      flipping: false,
      enlarge: false,
      intervalMs: 4500 + Math.random() * 6500,
    }));
    knownRef.current = new Set(pool.map((item) => item.id));
    cellsRef.current = next;
    setCells(next);
    if (!reducedRef.current && !pausedRef.current) {
      for (const cell of next) arm(cell.key, 800 + Math.random() * cell.intervalMs);
    }
    return () => clearTimers();
  }, [layout]);

  useEffect(() => {
    if (cells.length === 0) return;
    const fresh = media.filter((item) => !knownRef.current.has(item.id));
    if (fresh.length === 0) return;
    for (const item of fresh) knownRef.current.add(item.id);
    fresh.forEach((item, index) => {
      const target = cellsRef.current[index % cellsRef.current.length];
      if (!target) return;
      void preloadStill(wallStillUrl(item)).then(() => {
        setCells((prev) =>
          prev.map((cell) =>
            cell.key === target.key
              ? {
                  ...cell,
                  mediaId: item.id,
                  nextMediaId: null,
                  flipping: false,
                  enlarge: !reducedRef.current,
                }
              : cell
          )
        );
      });
    });
  }, [media, cells.length]);

  useEffect(() => {
    if (reduced || paused || cells.length === 0) {
      if (reduced || paused) clearTimers();
      return;
    }
    for (const cell of cellsRef.current) {
      if (cell.flipping || cell.enlarge || timersRef.current.has(cell.key)) continue;
      arm(cell.key, Math.random() * cell.intervalMs);
    }
  }, [paused, reduced, cells.length]);

  useEffect(() => clearTimers, []);

  const byId = new Map(media.map((item) => [item.id, item]));
  const gridStyle: CSSProperties = layout
    ? {
        display: "grid",
        gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
        gap: layout.gap,
        padding: layout.gap,
        width: "100%",
        height: "100%",
      }
    : { width: "100%", height: "100%" };

  return (
    <div ref={containerRef} className="mosaic-stage">
      <div style={gridStyle}>
        {cells.map((cell) => {
          const current = byId.get(cell.mediaId);
          const next = cell.nextMediaId ? byId.get(cell.nextMediaId) : undefined;
          if (!current) return null;
          return (
            <div
              key={cell.key}
              className={cell.enlarge ? "mosaic-cell is-enlarge" : "mosaic-cell"}
              style={{ gridColumn: `span ${cell.colSpan}`, gridRow: `span ${cell.rowSpan}` }}
              onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
                if (!event.animationName.includes("wall-debut-scale")) return;
                if (event.target !== event.currentTarget) return;
                setCells((prev) =>
                  prev.map((item) => (item.key === cell.key ? { ...item, enlarge: false } : item))
                );
              }}
            >
              <div
                className={cell.flipping ? "mosaic-flip is-flipping" : "mosaic-flip"}
                onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
                  if (event.target !== event.currentTarget) return;
                  if (!event.animationName.includes("mosaic-turn")) return;
                  const interval =
                    cellsRef.current.find((item) => item.key === cell.key)?.intervalMs ?? 7000;
                  setCells((prev) =>
                    prev.map((item) =>
                      item.key === cell.key
                        ? {
                            ...item,
                            mediaId: item.nextMediaId ?? item.mediaId,
                            nextMediaId: null,
                            flipping: false,
                          }
                        : item
                    )
                  );
                  if (!pausedRef.current && !reducedRef.current) arm(cell.key, interval);
                }}
              >
                <div className="mosaic-face">
                  <MosaicPhoto item={current} priority={cell.enlarge} />
                </div>
                <div className="mosaic-face is-back">
                  {next ? <MosaicPhoto item={next} priority /> : <MosaicPhoto item={current} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
