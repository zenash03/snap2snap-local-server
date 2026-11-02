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
