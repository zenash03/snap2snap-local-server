"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes, type VideoHTMLAttributes } from "react";

function useNearViewport<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;

    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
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
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [sources.join("|")]);

  const src = sources[index] ?? "";
  const onError = () => {
    setIndex((current) => (current < sources.length - 1 ? current + 1 : current));
  };

  return { src, onError, exhausted: index >= sources.length - 1 };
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
  const { src, onError, exhausted } = useFallbackSrc(near ? candidates : []);

  useEffect(() => {
    if (exhausted && !src) onExhausted?.();
  }, [exhausted, onExhausted, src]);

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
