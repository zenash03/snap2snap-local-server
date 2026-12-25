"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowsClockwiseIcon, CameraIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { guestTheme } from "@/lib/guest-theme";
import { cn } from "@/lib/utils";

type FacingMode = "user" | "environment";

type GuestCameraCaptureProps = {
  active: boolean;
  disabled?: boolean;
  light?: boolean;
  framePreviewUrl?: string | null;
  onCapture: (file: File) => void;
};

/** Captured photos are scaled so the longest side is at most this many pixels. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;
/** Ignore shutter taps that come faster than this (prevents accidental bursts). */
const SHUTTER_COOLDOWN_MS = 700;

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function GuestCameraCapture({
  active,
  disabled = false,
  light = false,
  framePreviewUrl = null,
  onCapture,
}: GuestCameraCaptureProps) {
  const t = guestTheme(light);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef(active);
  const requestId = useRef(0);
  const lastShotRef = useRef(0);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [flash, setFlash] = useState(false);
  const [facing, setFacing] = useState<FacingMode>("environment");
  const [error, setError] = useState<string | null>(null);
  const [frameAspect, setFrameAspect] = useState(1080 / 1350);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Turning the camera off clears its on-screen state straight away.
  if (!active && (live || starting)) {
    setLive(false);
    setStarting(false);
  }

  const release = () => {
    requestId.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLive(false);
    setStarting(false);
  };

  useEffect(() => {
    if (!active) {
      requestId.current += 1;
      stopStream(streamRef.current);
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    }
    return () => {
      requestId.current += 1;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [active]);

  const openDeviceCamera = () => {
    fallbackRef.current?.click();
  };

  const start = async (mode: FacingMode) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      openDeviceCamera();
      return;
    }

    const id = requestId.current + 1;
    requestId.current = id;
    setStarting(true);
    setError(null);
    stopStream(streamRef.current);
    streamRef.current = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });

      if (id !== requestId.current || !activeRef.current) {
        stopStream(stream);
        return;
      }

      const video = videoRef.current;
      if (!video) {
        stopStream(stream);
        return;
      }

      streamRef.current = stream;
      video.srcObject = stream;
      setFacing(mode);
      setLive(true);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      await video.play();
    } catch {
      if (id !== requestId.current) return;
      release();
      setError("Camera access was blocked. You can still open your device camera.");
    } finally {
      if (id === requestId.current) setStarting(false);
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const now = Date.now();
    if (now - lastShotRef.current < SHUTTER_COOLDOWN_MS) return;
    lastShotRef.current = now;

    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    setFlash(true);
    window.setTimeout(() => setFlash(false), 150);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `photo-${now}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      JPEG_QUALITY
    );
  };

  return (
    <div>
      {!live && (
        <Button
          type="button"
          className="h-12 w-full rounded-2xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:h-14 sm:text-base"
          disabled={disabled || starting}
          onClick={() => start(facing)}
        >
          <CameraIcon weight="bold" className="size-4 sm:size-5" />
          {starting ? "Opening camera…" : "Take a photo"}
        </Button>
      )}

      {/* The <video> stays mounted (visually hidden) so the stream can attach before it is shown. */}
      <div
        className={cn("relative overflow-hidden bg-black", live && "w-full rounded-3xl")}
        style={live ? { aspectRatio: frameAspect } : undefined}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Camera preview"
          className={cn(
            "bg-black object-cover",
            live ? "size-full" : "pointer-events-none absolute h-px w-px opacity-0",
            live && facing === "user" && "-scale-x-100"
          )}
        />
        {live && framePreviewUrl && (
          <img
            src={framePreviewUrl}
            alt=""
            className="pointer-events-none absolute inset-0 size-full"
            onLoad={(event) => {
              const image = event.currentTarget;
              if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                setFrameAspect(image.naturalWidth / image.naturalHeight);
              }
            }}
          />
        )}
        {live && (
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 rounded-3xl bg-white transition-opacity duration-150",
              flash ? "opacity-70" : "opacity-0"
            )}
          />
        )}
      </div>

      {live && (
        <div className="mt-3 flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            aria-label="Close camera"
            className={cn("size-12 rounded-full border p-0", t.tileBtn)}
            onClick={release}
          >
            <XIcon weight="bold" className="size-5" />
          </Button>

          <button
            type="button"
            aria-label="Take photo"
            disabled={disabled}
            onClick={capture}
            className={cn(
              "guest-shutter-ring flex size-16 items-center justify-center rounded-full border-4 p-1 transition active:scale-95 disabled:opacity-40",
              light ? "border-primary/50" : "border-white/80"
            )}
          >
            <span className="guest-shutter-dot block size-full rounded-full bg-primary" />
          </button>

          <Button
            type="button"
            variant="outline"
            aria-label="Flip camera"
            className={cn("size-12 rounded-full border p-0", t.tileBtn)}
            disabled={disabled || starting}
            onClick={() => start(facing === "environment" ? "user" : "environment")}
          >
            <ArrowsClockwiseIcon weight="bold" className="size-5" />
          </Button>
        </div>
      )}

      {error && (
        <div className="mt-3 space-y-2">
          <p className={cn("text-xs", t.muted)}>{error}</p>
          <Button
            type="button"
            variant="outline"
            className={cn("h-11 w-full rounded-2xl border", t.tileBtn)}
            disabled={disabled}
            onClick={openDeviceCamera}
          >
            Open device camera
          </Button>
        </div>
      )}

      <input
        ref={fallbackRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onCapture(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}