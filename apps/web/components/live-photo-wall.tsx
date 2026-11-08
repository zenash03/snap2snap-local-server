"use client";

import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import { PlayIcon } from "@phosphor-icons/react";
import type { SlideshowMedia } from "@/components/event-slideshow-overlay";

type CelebrateKind = "firework" | "flower";

type WallDrop = {
  key: number;
  mediaId: string;
  left: number;
  width: number;
  duration: number;
  delay: number;
  drift: number;
  tilt: number;
  kind: CelebrateKind | null;
};

type WallSession = {
  known: string[];
  newestAt: number;
  queue: string[];
  drops: WallDrop[];
  debutIds: string[];
};

const MAX_CELEBRATIONS = 3;
const SPARK_COLORS = ["#ffe56a", "#ff5ea8", "#7af0ff", "#ffffff", "#c084fc", "#ffb347"];
const PETAL_COLORS = ["#ff7eb3", "#ffd1e3", "#fff4b8", "#ff9f6e", "#f4f4ff", "#ffd166"];

let dropKey = 0;

function nextDropKey() {
  dropKey += 1;
  return dropKey;
}

function dropCount() {
  if (typeof window === "undefined") return 12;
  return Math.min(18, Math.max(8, Math.round(window.innerWidth / 110)));
}

function cardWidth() {
  const viewport = typeof window === "undefined" ? 1280 : window.innerWidth;
  const base = Math.min(250, Math.max(132, viewport * 0.16));
  return Math.round(base * (0.78 + Math.random() * 0.42));
}

function createDrop(item: SlideshowMedia, kind: CelebrateKind | null, ambient = false): WallDrop {
  const duration = 9 + Math.random() * 7;
  return {
    key: nextDropKey(),
    mediaId: item.id,
    left: 2 + Math.random() * 84,
    width: cardWidth(),
    duration,
    delay: ambient ? -Math.random() * duration : 0,
    drift: Math.round(-56 + Math.random() * 112),
    tilt: Math.round(-10 + Math.random() * 20),
    kind,
  };
}

function createAmbient(media: SlideshowMedia[]) {
  const count = dropCount();
  return Array.from({ length: count }, (_, index) =>
    createDrop(media[index % media.length], null, true)
  );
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

function stillUrl(item: SlideshowMedia) {
  if (item.thumbnailUrl) return item.thumbnailUrl;
  if (item.previewUrl) return item.previewUrl;
  if (item.type === "photo" || item.mimeType.startsWith("image/")) return item.url;
  return "";
}

function WallMedia({ item, celebrate }: { item: SlideshowMedia; celebrate: boolean }) {
  const image = stillUrl(item);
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

export function LivePhotoWall({
  media,
  paused,
}: {
  media: SlideshowMedia[];
  paused: boolean;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const mediaRef = useRef(media);
  mediaRef.current = media;
  const [session, setSession] = useState<WallSession | null>(null);

  useEffect(() => {
    if (media.length === 0) return;
    setSession((prev) => {
      if (!prev) {
        return {
          known: media.map((item) => item.id),
          newestAt: newestUploadAt(media),
          queue: [],
          drops: createAmbient(media),
          debutIds: [],
        };
      }
      const known = new Set(prev.known);
      const fresh = media.filter((item) => !known.has(item.id));
      if (fresh.length === 0) return prev;

      const arrivals = fresh.filter((item) => uploadedAt(item) >= prev.newestAt && prev.newestAt > 0);
      const queue = [...prev.queue];
      let newestAt = prev.newestAt;
      for (const item of fresh) {
        known.add(item.id);
        newestAt = Math.max(newestAt, uploadedAt(item));
      }
      for (const item of arrivals) queue.push(item.id);

      const spawned: WallDrop[] = [];
      let room = Math.max(0, MAX_CELEBRATIONS - prev.drops.filter((drop) => drop.kind).length);
      let kindIndex = known.size;
      while (room > 0 && queue.length > 0) {
        const id = queue.shift();
        const item = id ? media.find((entry) => entry.id === id) : undefined;
        if (item) spawned.push(createDrop(item, celebrateKind(kindIndex)));
        kindIndex += 1;
        room -= 1;
      }

      return {
        known: [...known],
        newestAt,
        queue,
        drops: [...prev.drops, ...spawned],
        debutIds: [...prev.debutIds, ...arrivals.map((item) => item.id)],
      };
    });
  }, [media]);

  if (!session || media.length === 0) return null;

  const byId = new Map(media.map((item) => [item.id, item]));

  const finishDrop = (key: number, kind: CelebrateKind | null) => {
    const pool = mediaRef.current;
    if (pool.length === 0) return;
    setSession((prev) => {
      if (!prev) return prev;
      if (kind) {
        const queue = [...prev.queue];
        const nextId = queue.shift();
        const nextItem = nextId ? pool.find((item) => item.id === nextId) : undefined;
        const drops = prev.drops.filter((drop) => drop.key !== key);
        if (nextItem) {
          drops.push(createDrop(nextItem, celebrateKind(prev.known.length + drops.length)));
        }
        return { ...prev, queue, drops };
      }
      const item = pool[Math.floor(Math.random() * pool.length)];
      return {
        ...prev,
        drops: prev.drops.map((drop) => (drop.key === key ? createDrop(item, null) : drop)),
      };
    });
  };

  const clearDebut = (id: string) => {
    setSession((prev) => {
      if (!prev || !prev.debutIds.includes(id)) return prev;
      return { ...prev, debutIds: prev.debutIds.filter((itemId) => itemId !== id) };
    });
  };

  if (reducedMotion) {
    const items = media.slice(0, 18);
    return (
      <div className="grid w-full max-w-6xl grid-cols-2 gap-3 px-6 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item) => {
          const debut = session.debutIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={debut ? "wall-flip is-celebrate" : undefined}
              onAnimationEnd={(event) => {
                if (event.target !== event.currentTarget) return;
                clearDebut(item.id);
              }}
            >
              {debut && (session.debutIds.indexOf(item.id) % 2 === 0 ? <FireworkBurst /> : <FlowerBurst />)}
              <WallMedia item={item} celebrate={debut} />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={paused ? "wall-layer is-paused" : "wall-layer"} aria-hidden>
      {session.drops.map((drop) => {
        const item = byId.get(drop.mediaId);
        if (!item) return null;
        const style = {
          left: `${drop.left}%`,
          width: drop.width,
          animationDuration: `${drop.duration}s`,
          animationDelay: `${drop.delay}s`,
          "--drift": `${drop.drift}px`,
          "--tilt": `${drop.tilt}deg`,
        } as CSSProperties;
        return (
          <div
            key={drop.key}
            className={drop.kind ? "wall-drop is-debut" : "wall-drop"}
            style={style}
            onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) => {
              if (event.target !== event.currentTarget) return;
              if (!event.animationName.includes("wall-rain")) return;
              finishDrop(drop.key, drop.kind);
            }}
          >
            <div className={drop.kind ? "wall-flip is-celebrate" : "wall-flip"}>
              {drop.kind === "firework" && <FireworkBurst />}
              {drop.kind === "flower" && <FlowerBurst />}
              <WallMedia item={item} celebrate={Boolean(drop.kind)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
