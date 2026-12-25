"use client";

import { useLatestRef } from "@/lib/use-latest-ref";
import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import { PlayIcon } from "@phosphor-icons/react";
import type { SlideshowMedia } from "@/components/event-slideshow-overlay";
import { preloadStill, wallStillUrl } from "@/lib/wall-still";

type CelebrateKind = "firework" | "flower";

type WallDrop = {
  key: number;
  mediaId: string;
  lane: number;
  y: number;
  vy: number;
  baseVy: number;
  tilt: number;
  kind: CelebrateKind | null;
  celebrate: boolean;
  pushed: boolean;
};

type WallSession = {
  known: string[];
  newestAt: number;
  queue: string[];
  drops: WallDrop[];
};

type Stage = { w: number; h: number };

const MAX_CELEBRATIONS = 3;
const MIN_VY = 42;
const MAX_VY = 210;
const CARD_GAP = 18;
const SPARK_COLORS = ["#ffe56a", "#ff5ea8", "#7af0ff", "#ffffff", "#c084fc", "#ffb347"];
const PETAL_COLORS = ["#ff7eb3", "#ffd1e3", "#fff4b8", "#ff9f6e", "#f4f4ff", "#ffd166"];

let dropKey = 0;

function nextDropKey() {
  dropKey += 1;
  return dropKey;
}

function stageMetrics(width: number) {
  const cardW = Math.round(Math.min(220, Math.max(120, width * 0.15)));
  const lanePitch = cardW + 40;
  const lanes = Math.max(1, Math.floor(Math.max(width, lanePitch) / lanePitch));
  const laneW = width / lanes;
  const cardH = Math.round(cardW * (4 / 3) + 56);
  return { cardW, cardH, lanes, laneW, gap: CARD_GAP };
}

function cruiseSpeed() {
  return 52 + Math.random() * 34;
}

function makeDrop(
  item: SlideshowMedia,
  lane: number,
  y: number,
  kind: CelebrateKind | null
): WallDrop {
  const vy = cruiseSpeed();
  return {
    key: nextDropKey(),
    mediaId: item.id,
    lane,
    y,
    vy,
    baseVy: vy,
    tilt: Math.round(-2 + Math.random() * 4),
    kind,
    celebrate: kind != null,
    pushed: false,
  };
}

function createAmbient(media: SlideshowMedia[], width: number, height: number) {
  const { lanes, cardH, gap } = stageMetrics(width);
  const span = cardH + gap;
  const perLane = Math.max(1, Math.floor((height + cardH) / span));
  const drops: WallDrop[] = [];
  for (let lane = 0; lane < lanes; lane += 1) {
    for (let index = 0; index < perLane; index += 1) {
      const item = media[(lane * perLane + index) % media.length];
      drops.push(makeDrop(item, lane, -cardH + index * span, null));
    }
  }
  return drops;
}

function pickLane(drops: WallDrop[], lanes: number, targetY: number) {
  let best = 0;
  let bestDist = -1;
  for (let lane = 0; lane < lanes; lane += 1) {
    let nearest = Number.POSITIVE_INFINITY;
    for (const drop of drops) {
      if (drop.lane !== lane) continue;
      nearest = Math.min(nearest, Math.abs(drop.y - targetY));
    }
    if (nearest > bestDist) {
      bestDist = nearest;
      best = lane;
    }
  }
  return best;
}

function reflowDrops(drops: WallDrop[], width: number) {
  const { lanes, cardH, gap } = stageMetrics(width);
  const span = cardH + gap;
  drops.forEach((drop, index) => {
    drop.lane = index % lanes;
  });
  for (let lane = 0; lane < lanes; lane += 1) {
    const group = drops.filter((drop) => drop.lane === lane).sort((a, b) => a.y - b.y);
    for (let index = 1; index < group.length; index += 1) {
      const minY = group[index - 1].y + span;
      if (group[index].y < minY) group[index].y = minY;
    }
  }
}

function stepRain(session: WallSession, stage: Stage, dt: number, media: SlideshowMedia[]) {
  const { cardH, gap, lanes } = stageMetrics(stage.w);
  const span = cardH + gap;
  let changed = false;
  for (const drop of session.drops) {
    drop.pushed = false;
    if (drop.vy > 0) drop.y += drop.vy * dt;
  }

  for (let lane = 0; lane < lanes; lane += 1) {
    const group = session.drops.filter((drop) => drop.lane === lane).sort((a, b) => a.y - b.y);
    for (let index = 0; index < group.length - 1; index += 1) {
      const upper = group[index];
      const lower = group[index + 1];
      if (upper.y > stage.h && lower.y > stage.h) continue;
      const minY = upper.y + span;
      if (lower.y >= minY) continue;
      const push = minY - lower.y;
      lower.y += push;
      lower.vy = Math.min(MAX_VY, lower.vy + 80);
      upper.vy = Math.max(MIN_VY, Math.min(upper.vy, lower.vy) * 0.9);
      lower.pushed = true;
      upper.pushed = true;
    }

    const waiting = group.filter((drop) => drop.y > stage.h).sort((a, b) => a.y - b.y);
    const active = group.filter((drop) => drop.y <= stage.h);
    let top = Number.POSITIVE_INFINITY;
    for (const drop of active) top = Math.min(top, drop.y);
    if (waiting.length > 0 && top > span) {
      const drop = waiting[0];
      drop.y = -cardH - gap;
      drop.vy = drop.baseVy;
      drop.celebrate = false;
      drop.kind = null;
      if (media.length > 0) {
        const next = media[Math.floor(Math.random() * media.length)];
        if (next.id !== drop.mediaId) {
          drop.mediaId = next.id;
          changed = true;
        }
      }
      waiting.shift();
    }
    waiting.forEach((drop, index) => {
      drop.y = stage.h + 8 + index * span;
      drop.vy = 0;
    });
  }

  for (const drop of session.drops) {
    if (drop.pushed || drop.y > stage.h) continue;
    drop.vy += (drop.baseVy - drop.vy) * Math.min(1, dt * 1.4);
    drop.vy = Math.max(MIN_VY, Math.min(MAX_VY, drop.vy));
  }

  return changed;
}

function celebrateKind(index: number): CelebrateKind {
  return index % 2 === 0 ? "firework" : "flower";
}

function uploadedAt(item: SlideshowMedia) {
  const value = Date.parse(item.createdAt);
  return Number.isFinite(value) ? value : 0;
}

function newestUploadAt(items: SlideshowMedia[]) {
  return items.reduce((max, item) => Math.max(max, uploadedAt(item)), 0);
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  return reduced;
}

function WallMedia({ item, celebrate }: { item: SlideshowMedia; celebrate: boolean }) {
  const image = wallStillUrl(item);
  const showVideo = item.type === "video" && (celebrate || !image);
  const label = item.guestName ?? item.caption ?? "";

  return (
    <div className="wall-card">
      <div className="wall-media">
        {showVideo ? (
          <video
            src={item.url}
            className="size-full object-cover"
            muted
            loop
            playsInline
            autoPlay
          />
        ) : (
          <img
            src={image || item.url}
            alt={label || "Uploaded media"}
            className="size-full object-cover"
            draggable={false}
            decoding="async"
            fetchPriority={celebrate ? "high" : "auto"}
          />
        )}
        {item.type === "video" && !showVideo && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-black/45 text-white">
              <PlayIcon weight="fill" className="size-5" />
            </span>
          </span>
        )}
      </div>
      {label && <p className="wall-name">{label}</p>}
    </div>
  );
}

function FireworkBurst() {
  return (
    <div className="wall-burst" aria-hidden>
      {SPARK_COLORS.flatMap((color, colorIndex) => {
        const count = colorIndex < 2 ? 3 : 2;
        return Array.from({ length: count }, (_, index) => {
          const i = colorIndex * 3 + index;
          const angle = (i / 16) * Math.PI * 2 - Math.PI / 2;
          const dist = 42 + (i % 4) * 18;
          return (
            <span
              key={`${color}-${index}`}
              className="wall-spark"
              style={
                {
                  "--c": color,
                  "--dx": `${Math.cos(angle) * dist}px`,
                  "--dy": `${Math.sin(angle) * dist}px`,
                  animationDelay: `${(i % 5) * 40}ms`,
                } as CSSProperties
              }
            />
          );
        });
      })}
    </div>
  );
}

function FlowerBurst() {
  return (
    <div className="wall-burst" aria-hidden>
      {PETAL_COLORS.map((color, index) => (
        <span
          key={color}
          className="wall-petal"
          style={
            {
              "--i": index,
              "--petal": color,
            } as CSSProperties
          }
        />
      ))}
      <span className="wall-flower-core" />
    </div>
  );
}

export function LivePhotoWall({
  media,
  paused,
}: {
  media: SlideshowMedia[];
  paused: boolean;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const mediaRef = useLatestRef(media);
  const pausedRef = useLatestRef(paused);
  const sessionRef = useRef<WallSession | null>(null);
  const stageRef = useRef<Stage>({ w: 0, h: 0 });
  // Width for rendering card positions; the ref is for timers.
  const [stageWidth, setStageWidth] = useState(0);
  const layerRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const generation = useRef(0);
  const [session, setSession] = useState<WallSession | null>(null);

  const publish = (next: WallSession) => {
    sessionRef.current = next;
    setSession({ ...next, drops: [...next.drops] });
  };

  useEffect(() => {
    const el = layerRef.current;
    if (!el || reducedMotion) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const next = {
        w: rect.width || window.innerWidth,
        h: rect.height || window.innerHeight,
      };
      const prev = stageRef.current;
      stageRef.current = next;
      if (sessionRef.current && (prev.w !== next.w || prev.h !== next.h) && next.w > 0) {
        reflowDrops(sessionRef.current.drops, next.w);
      }
    };
    measure();
    // Fires once on observe, then on every resize.
    const observer = new ResizeObserver(() => {
      measure();
      setStageWidth(stageRef.current.w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion, media.length]);

  useEffect(() => {
    if (reducedMotion || media.length === 0) return;
    const gen = (generation.current += 1);
    const stage = () => {
      const current = stageRef.current;
      return {
        w: current.w || window.innerWidth,
        h: current.h || window.innerHeight,
      };
    };

    void (async () => {
      const size = stage();
      const current = sessionRef.current;
      if (!current) {
        if (generation.current !== gen) return;
        publish({
          known: media.map((item) => item.id),
          newestAt: newestUploadAt(media),
          queue: [],
          drops: createAmbient(media, size.w, size.h),
        });
        return;
      }

      const known = new Set(current.known);
      const fresh = media.filter((item) => !known.has(item.id));
      if (fresh.length === 0) return;
      const arrivals = fresh.filter(
        (item) => uploadedAt(item) >= current.newestAt && current.newestAt > 0
      );
      const queue = [...current.queue, ...arrivals.map((item) => item.id)];
      let room = Math.max(0, MAX_CELEBRATIONS - current.drops.filter((drop) => drop.celebrate).length);
      const pending: SlideshowMedia[] = [];
      while (room > 0 && queue.length > 0) {
        const id = queue.shift();
        const item = id ? media.find((entry) => entry.id === id) : undefined;
        if (item) pending.push(item);
        room -= 1;
      }
      await Promise.all(pending.map((item) => preloadStill(wallStillUrl(item))));
      if (generation.current !== gen || !sessionRef.current) return;

      const sessionNow = sessionRef.current;
      const metrics = stageMetrics(stage().w);
      const targetY = stage().h * 0.1;
      let kindIndex = known.size;
      const spawned = pending.map((item) => {
        const lane = pickLane(sessionNow.drops, metrics.lanes, targetY);
        const drop = makeDrop(item, lane, targetY, celebrateKind(kindIndex));
        kindIndex += 1;
        return drop;
      });
      for (const item of fresh) known.add(item.id);
      publish({
        known: [...known],
        newestAt: Math.max(sessionNow.newestAt, newestUploadAt(fresh)),
        queue,
        drops: [...sessionNow.drops, ...spawned],
      });
    })();
    return () => {
      generation.current += 1;
    };
  }, [media, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || media.length === 0) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const live = sessionRef.current;
      const stage = stageRef.current;
      if (!pausedRef.current && live && stage.w > 0 && stage.h > 0) {
        const changed = stepRain(live, stage, dt, mediaRef.current);
        const metrics = stageMetrics(stage.w);
        for (const drop of live.drops) {
          const node = nodesRef.current.get(drop.key);
          if (!node) continue;
          const left = drop.lane * metrics.laneW + (metrics.laneW - metrics.cardW) / 2;
          node.style.left = `${left}px`;
          node.style.width = `${metrics.cardW}px`;
          node.style.transform = `translate3d(0, ${drop.y}px, 0) rotate(${drop.tilt}deg)`;
        }
        if (changed) setSession({ ...live, drops: [...live.drops] });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, media.length]);

  const finishCelebration = (key: number) => {
    const live = sessionRef.current;
    const pool = mediaRef.current;
    if (!live) return;
    const drop = live.drops.find((item) => item.key === key);
    if (!drop?.celebrate) return;
    drop.celebrate = false;
    const nextId = live.queue.shift();
    const nextItem = nextId ? pool.find((item) => item.id === nextId) : undefined;
    if (!nextItem) {
      publish(live);
      return;
    }
    void preloadStill(wallStillUrl(nextItem)).then(() => {
      const sessionNow = sessionRef.current;
      if (!sessionNow) return;
      const size = stageRef.current.h || window.innerHeight;
      const metrics = stageMetrics(stageRef.current.w || window.innerWidth);
      const lane = pickLane(sessionNow.drops, metrics.lanes, size * 0.1);
      sessionNow.drops = [
        ...sessionNow.drops,
        makeDrop(nextItem, lane, size * 0.1, celebrateKind(sessionNow.known.length)),
      ];
      publish(sessionNow);
    });
  };

  if (media.length === 0) return null;

  if (reducedMotion) {
    return (
      <div className="grid w-full max-w-6xl grid-cols-2 gap-3 px-6 sm:grid-cols-3 md:grid-cols-4">
        {media.slice(0, 18).map((item) => (
          <WallMedia key={item.id} item={item} celebrate={false} />
        ))}
      </div>
    );
  }

  const metrics = stageMetrics(stageWidth || 1280);
  const byId = new Map(media.map((item) => [item.id, item]));

  return (
    <div ref={layerRef} className={paused ? "wall-layer is-paused" : "wall-layer"} aria-hidden>
      {session?.drops.map((drop) => {
        const item = byId.get(drop.mediaId);
        if (!item) return null;
        const left = drop.lane * metrics.laneW + (metrics.laneW - metrics.cardW) / 2;
        return (
          <div
            key={drop.key}
            ref={(node) => {
              if (node) nodesRef.current.set(drop.key, node);
              else nodesRef.current.delete(drop.key);
            }}
            className={drop.celebrate ? "wall-drop is-debut" : "wall-drop"}
            style={{ left, width: metrics.cardW, transform: `translate3d(0, ${drop.y}px, 0) rotate(${drop.tilt}deg)` }}
          >
            <div
              className={drop.celebrate ? "wall-flip is-celebrate" : "wall-flip"}
              onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
                if (event.target !== event.currentTarget) return;
                if (!event.animationName.includes("wall-card-flip")) return;
                finishCelebration(drop.key);
              }}
            >
              {drop.kind === "firework" && drop.celebrate && <FireworkBurst />}
              {drop.kind === "flower" && drop.celebrate && <FlowerBurst />}
              <WallMedia item={item} celebrate={drop.celebrate} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
