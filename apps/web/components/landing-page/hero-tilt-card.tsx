"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Images, QrCode, Upload } from "lucide-react";
import { HeroLiveFeed, type LiveMoment } from "@/components/landing-page/hero-live-feed";

// Tweak these to taste (degrees / px)
const MAX_TILT_X = 10; // up/down follow
const MAX_TILT_Y = 14; // left/right follow
const MAX_TILT_Z = 2; // tiny roll while following
const PROXIMITY = 140; // how far outside the card the cursor starts to count

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

type HeroTiltCardProps = {
  imageSrc?: string;
  imageAlt?: string;
  captionLabel?: string;
  caption?: string;
  moments?: readonly LiveMoment[];
};

export function HeroTiltCard({
  imageSrc = "/images/Event photo sharing made easy.webp",
  imageAlt = "Guest gallery on a phone — photos from a real event",
  captionLabel = "Shared album",
  caption = "Every angle, from every guest.",
  moments,
}: HeroTiltCardProps = {}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const tilt = tiltRef.current;
    const glare = glareRef.current;
    if (!root || !tilt || !glare) return;

    // Respect users who turned animations off
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const cur = { x: 0, y: 0, z: 0, follow: 0, gx: 50, gy: 50 };
    const pointer = { nx: 0, ny: 0, active: false };
    let visible = true;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return; // no cursor on touch
      const r = root.getBoundingClientRect();
      pointer.active =
        e.clientX > r.left - PROXIMITY &&
        e.clientX < r.right + PROXIMITY &&
        e.clientY > r.top - PROXIMITY &&
        e.clientY < r.bottom + PROXIMITY;
      if (pointer.active) {
        pointer.nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
        pointer.ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
      }
    };
    const onLeave = () => {
      pointer.active = false;
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0 }
    );
    io.observe(root);

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;

      // Slow idle sway on all three axes (different speeds so it never looks looped)
      const idleX = Math.sin(t * 0.00055) * 3.2;
      const idleY = Math.sin(t * 0.00042 + 1.3) * 5;
      const idleZ = Math.sin(t * 0.00031 + 2.1) * 1;

      // 0 = idle sway, 1 = following cursor (eased so it blends smoothly)
      cur.follow = lerp(cur.follow, pointer.active ? 1 : 0, 0.06);

      const targetX = lerp(idleX, -pointer.ny * MAX_TILT_X, cur.follow);
      const targetY = lerp(idleY, pointer.nx * MAX_TILT_Y, cur.follow);
      const targetZ = lerp(idleZ, pointer.nx * pointer.ny * MAX_TILT_Z, cur.follow);

      cur.x = lerp(cur.x, targetX, 0.1);
      cur.y = lerp(cur.y, targetY, 0.1);
      cur.z = lerp(cur.z, targetZ, 0.1);
      cur.gx = lerp(cur.gx, 50 + pointer.nx * 50, 0.1);
      cur.gy = lerp(cur.gy, 50 + pointer.ny * 50, 0.1);

      tilt.style.transform = `rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(
        2
      )}deg) rotateZ(${cur.z.toFixed(2)}deg) scale(${(1 + cur.follow * 0.02).toFixed(3)})`;

      glare.style.opacity = (cur.follow * 0.9).toFixed(2);
      glare.style.background = `radial-gradient(circle at ${cur.gx.toFixed(
        1
      )}% ${cur.gy.toFixed(1)}%, rgba(255,255,255,0.22), transparent 55%)`;
    };

    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="hero-in relative mx-auto w-full max-w-[640px] lg:ml-auto"
      style={{ perspective: "1200px", ["--d" as string]: "250ms" }}
    >
      <div
        ref={tiltRef}
        className="relative aspect-[0.96] will-change-transform sm:aspect-[1.12]"
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Decorative blobs — pushed back / forward in 3D for parallax */}
        <div
          aria-hidden="true"
          className="absolute -right-5 -top-5 size-24 rounded-full bg-brand-purple/45 sm:-right-7 sm:-top-7 sm:size-36"
          style={{ transform: "translateZ(-50px)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-6 -left-5 size-28 rounded-full border border-[var(--highlight)]/45 sm:-bottom-8 sm:-left-8 sm:size-40"
          style={{ transform: "translateZ(-40px)" }}
        />

        {/* Photo card (overflow-hidden flattens children, so overlays live outside it) */}
        <div className="absolute inset-0 overflow-hidden rounded-[2rem] bg-[#302837] shadow-[0_30px_80px_-28px_rgba(0,0,0,0.75)] sm:rounded-[2.5rem]">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 54vw"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-brand-black-2/75 via-transparent to-brand-black-2/15"
          />
          {/* Cursor glare */}
          <div
            ref={glareRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0"
          />
        </div>

        {/* Top floating badge — floats above the photo */}
        <div
          role="group"
          aria-label="How guests join"
          className="absolute left-3 right-3 top-3 rounded-2xl border border-white/20 bg-[#16111d]/85 p-3 text-white shadow-lg backdrop-blur-md sm:left-5 sm:right-auto sm:top-5 sm:w-[18rem]"
          style={{ transform: "translateZ(55px)" }}
        >
          <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white/65">
            How guests join
          </p>
          <div className="flex items-center justify-between gap-1.5">
            {[
              { Icon: QrCode, label: "Scan QR" },
              { Icon: Upload, label: "Upload" },
              { Icon: Images, label: "Gallery" },
            ].map(({ Icon, label }, i) => (
              <span
                key={label}
                className="hero-join-step inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:text-xs"
                style={{ animationDelay: `${i * 1.2}s` }}
              >
                <Icon aria-hidden="true" className="size-3.5 text-[var(--highlight)]" />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom caption */}
        <div
          className="absolute bottom-5 left-5 right-5 text-white sm:bottom-7 sm:left-7 sm:right-7"
          style={{ transform: "translateZ(35px)" }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
            {captionLabel}
          </p>
          <p className="mt-2 max-w-[18rem] text-2xl font-medium leading-tight tracking-[-0.04em] sm:text-3xl">
            {caption}
          </p>
        </div>

        {/* Live activity: polaroids dropping in + "just added" toasts */}
        <HeroLiveFeed moments={moments} />
      </div>
    </div>
  );
}