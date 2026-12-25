"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes, type VideoHTMLAttributes } from "react";

function useNearViewport<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;

    if (typeof IntersectionObserver === "undefined") {
      // Very old browsers: just load it, on the next frame.
      const frame = requestAnimationFrame(() => setNear(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  return { ref, near };
}

function useFallbackSrc(candidates: (string | undefined | null)[]) {
  const sources = candidates.filter((value): value is string => Boolean(value));
  const sourceKey = sources.join("|");
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [triedKey, setTriedKey] = useState(sourceKey);

  // New sources: start again from the first one.
  if (triedKey !== sourceKey) {
    setTriedKey(sourceKey);
    setIndex(0);
    setFailed(false);
  }

  const src = sources[index] ?? "";
  const onError = () => {
    if (index < sources.length - 1) {
      setIndex(index + 1);
      return;
    }
    setFailed(true);
  };

  return { src, onError, failed };
}

export function LazyImage({
  src,
  alt = "",
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const { ref, near } = useNearViewport<HTMLImageElement>();

  return (
    <img
      {...props}
      ref={ref}
      alt={alt}
      src={near ? src : undefined}
      loading="lazy"
      decoding="async"
    />
  );
}

/** Grid: thumb → preview → full. Lightbox: preview → full. */
export function LazyGalleryPhoto({
  thumbnailUrl,
  previewUrl,
  fullUrl,
  variant = "grid",
  alt = "",
  className,
  onExhausted,
}: {
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
  fullUrl: string;
  variant?: "grid" | "view";
  alt?: string;
  className?: string;
  onExhausted?: () => void;
}) {
  const { ref, near } = useNearViewport<HTMLImageElement>();
  const candidates =
    variant === "view" ? [previewUrl, fullUrl] : [thumbnailUrl, previewUrl, fullUrl];
  const { src, onError, failed } = useFallbackSrc(near ? candidates : []);

  useEffect(() => {
    if (near && failed) onExhausted?.();
  }, [failed, near, onExhausted]);

  return (
    <img
      ref={ref}
      alt={alt}
      className={className}
      src={src || undefined}
      loading="lazy"
      decoding="async"
      onError={onError}
    />
  );
}

export function GalleryViewPhoto({
  previewUrl,
  fullUrl,
  alt = "",
  className,
}: {
  previewUrl?: string | null;
  fullUrl: string;
  alt?: string;
  className?: string;
}) {
  const { src, onError } = useFallbackSrc([previewUrl, fullUrl]);

  return <img alt={alt} className={className} src={src || undefined} onError={onError} />;
}

export function LazyVideo({
  src,
  ...props
}: VideoHTMLAttributes<HTMLVideoElement>) {
  const { ref, near } = useNearViewport<HTMLVideoElement>();

  return (
    <video
      {...props}
      ref={ref}
      src={near ? src : undefined}
      preload="none"
      muted
      playsInline
    />
  );
}
