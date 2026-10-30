"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowsClockwiseIcon, CameraIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FacingMode = "user" | "environment";

type GuestCameraCaptureProps = {
  active: boolean;
  disabled?: boolean;
  onCapture: (file: File) => void;
};

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function GuestCameraCapture({
  active,
  disabled = false,
  onCapture,
}: GuestCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef(active);
  const requestId = useRef(0);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [facing, setFacing] = useState<FacingMode>("environment");
  const [error, setError] = useState<string | null>(null);

  activeRef.current = active;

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
      setLive(false);
      setStarting(false);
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
      setError("Camera permission was blocked. You can still open your device camera.");
    } finally {
      if (id === requestId.current) setStarting(false);
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div className="space-y-2">
      {!live && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full rounded-full"
          disabled={disabled || starting}
          onClick={() => start(facing)}
        >
          <CameraIcon />
          {starting ? "Opening camera…" : "Take a photo"}
        </Button>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        aria-label="Camera preview"
        className={cn(
          "w-full rounded-lg bg-black object-cover",
          live ? "aspect-[3/4] sm:aspect-video" : "pointer-events-none absolute h-px w-px opacity-0"
        )}
      />

      {live && (
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="flex-1 rounded-full"
            disabled={disabled}
            onClick={capture}
          >
            Capture
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="rounded-full"
            disabled={disabled || starting}
            aria-label="Flip camera"
            onClick={() => start(facing === "environment" ? "user" : "environment")}
          >
            <ArrowsClockwiseIcon />
          </Button>
          <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={release}>
            Close
          </Button>
        </div>
      )}

      {error && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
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
