"use client";

import { useOnReconnect } from "@/lib/use-online";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  ArrowsClockwiseIcon,
  CheckIcon,
  ImagesIcon,
  XIcon,
} from "@phosphor-icons/react";
import { uploadGuestFile } from "@/lib/guest-upload-file";
import { looksLikeMedia, prepareUploadFile } from "@/lib/prepare-upload-files";
import { cn } from "@/lib/utils";

/**
 * Full-screen, Instagram-style camera for guests.
 *
 * Photo mode:   shutter → preview → Share  (uploads straight to the album)
 * Collage mode: shutter ×2–6 → Next        (hands the shots to the collage studio)
 *
 * Falls back to the phone's own camera app when live camera access is not
 * available or is blocked.
 */

type Mode = "photo" | "collage";
type Facing = "user" | "environment";

type Shot = { file: File; url: string };

/** Captured photos are scaled so the longest side is at most this many pixels. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;
const SHUTTER_COOLDOWN_MS = 500;
export const QUICK_COLLAGE_MAX = 6;
const QUICK_COLLAGE_MIN = 2;

/** Render only while the camera is open; unmounting turns the camera off. */
type GuestQuickCameraProps = {
  onClose: () => void;
  slug: string;
  guestId: string;
  guestName: string;
  /** Event frame drawn over photos (shown in photo mode, like the upload popup). */
  framePreviewUrl?: string | null;
  requireMediaApproval?: boolean;
  /** Start in this mode. */
  initialMode?: Mode;
  /** When false, only collage mode is offered (nothing is uploaded from it). */
  uploadsEnabled?: boolean;
  onUploaded: () => void;
  /** Collage mode: the guest tapped Next with these shots. */
  onCollage: (files: File[]) => void;
};

let shotSeq = 0;

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function GuestQuickCamera({
  onClose,
  slug,
  guestId,
  guestName,
  framePreviewUrl = null,
  requireMediaApproval = false,
  initialMode = "photo",
  uploadsEnabled = true,
  onUploaded,
  onCollage,
}: GuestQuickCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef(0);
  const lastShotRef = useRef(0);
  const libraryRef = useRef<HTMLInputElement>(null);
  const nativeCameraRef = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<Set<string>>(new Set());

  const [mode, setMode] = useState<Mode>(uploadsEnabled ? initialMode : "collage");
  const [facing, setFacing] = useState<Facing>("environment");
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [flash, setFlash] = useState(false);

  // Photo mode: the shot being reviewed, and its upload.
  const [review, setReview] = useState<Shot | null>(null);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Collage mode: shots taken so far.
  const [shots, setShots] = useState<Shot[]>([]);
  const [preparing, setPreparing] = useState(false);

  const track = (file: File): Shot => {
    const url = URL.createObjectURL(file);
    urlsRef.current.add(url);
    return { file, url };
  };

  const forget = (url: string) => {
    URL.revokeObjectURL(url);
    urlsRef.current.delete(url);
  };

  const release = useCallback(() => {
    requestRef.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLive(false);
    setStarting(false);
  }, []);

  const start = useCallback(async (mode: Facing) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setBlocked(true);
      return;
    }
    const id = requestRef.current + 1;
    requestRef.current = id;
    setStarting(true);
    stopStream(streamRef.current);
    streamRef.current = null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (id !== requestRef.current) {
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
      setBlocked(false);
      await video.play().catch(() => undefined);
    } catch {
      if (id !== requestRef.current) return;
      release();
      setBlocked(true);
    } finally {
      if (id === requestRef.current) setStarting(false);
    }
  }, [release]);

  // Mount → camera on; unmount → camera off and previews freed.
  useEffect(() => {
    const urls = urlsRef.current;
    queueMicrotask(() => void start("environment"));
    return () => {
      release();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [start, release]);

  // Lock page scrolling behind the camera.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const addShot = (file: File) => {
    if (mode === "photo") {
      setError(null);
      setCaption("");
      setReview(track(file));
      return;
    }
    setShots((prev) => (prev.length >= QUICK_COLLAGE_MAX ? prev : [...prev, track(file)]));
  };

  /** Shutter tap; `at` is the tap's timestamp, used to ignore double taps. */
  const capture = (at: number) => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    if (mode === "collage" && shots.length >= QUICK_COLLAGE_MAX) return;
    if (lastShotRef.current && at - lastShotRef.current < SHUTTER_COOLDOWN_MS) return;
    lastShotRef.current = at;
    const shotNumber = ++shotSeq;

    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    // Selfies are mirrored on screen; save them the way they looked.
    if (facing === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    setFlash(true);
    window.setTimeout(() => setFlash(false), 160);
    navigator.vibrate?.(15);

    canvas.toBlob(
      (blob) => {
        if (blob) addShot(new File([blob], `photo-${Math.round(at)}-${shotNumber}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      JPEG_QUALITY
    );
  };

  /** Files from the library or the phone's camera app. */
  const addPicked = async (files: File[]) => {
    const media = files.filter(looksLikeMedia);
    if (!media.length) return;
    setPreparing(true);
    try {
      if (mode === "photo") {
        addShot(await prepareUploadFile(media[0]));
      } else {
        const room = QUICK_COLLAGE_MAX - shots.length;
        const images = media.filter((f) => !f.type.startsWith("video/")).slice(0, room);
        const prepared: File[] = [];
        for (const file of images) prepared.push(await prepareUploadFile(file));
        setShots((prev) => [...prev, ...prepared.map(track)].slice(0, QUICK_COLLAGE_MAX));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read this file.");
    } finally {
      setPreparing(false);
    }
  };

  const retake = () => {
    if (review) forget(review.url);
    setReview(null);
    setError(null);
    setWaitingForSignal(false);
    setProgress(null);
  };

  const [waitingForSignal, setWaitingForSignal] = useState(false);

  const share = async () => {
    if (!review || progress !== null) return;
    if (!navigator.onLine) {
      setWaitingForSignal(true);
      setError(null);
      return;
    }
    setWaitingForSignal(false);
    setError(null);
    setProgress(0);
    try {
      await uploadGuestFile({
        slug,
        file: review.file,
        guestName,
        guestId,
        caption: caption.trim(),
        onProgress: setProgress,
      });
      forget(review.url);
      setReview(null);
      setCaption("");
      setProgress(null);
      setToast(requireMediaApproval ? "Sent! It shows after the host approves it." : "Added to the album!");
      onUploaded();
    } catch (err) {
      setProgress(null);
      if (!navigator.onLine) {
        setWaitingForSignal(true);
        return;
      }
      setError(err instanceof Error && err.message ? err.message : "Upload failed. Try again.");
    }
  };

  // Signal back: send the photo that was waiting.
  useOnReconnect(() => {
    if (waitingForSignal) void share();
  });

  const removeShot = (url: string) => {
    forget(url);
    setShots((prev) => prev.filter((s) => s.url !== url));
  };

  const goCollage = () => {
    if (shots.length < QUICK_COLLAGE_MIN) return;
    onCollage(shots.map((s) => s.file));
  };

  const close = () => {
    if (progress !== null) return;
    if (mode === "collage" && shots.length > 0 && !window.confirm("Discard these photos?")) return;
    onClose();
  };

  const uploading = progress !== null;
  const collageFull = shots.length >= QUICK_COLLAGE_MAX;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Camera"
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
    >
      {/* Viewfinder */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Camera preview"
          className={cn("absolute inset-0 size-full object-cover", facing === "user" && "-scale-x-100", !live && "opacity-0")}
        />
        {live && mode === "photo" && framePreviewUrl && !review && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={framePreviewUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-contain" />
        )}
        <div
          aria-hidden
          className={cn("pointer-events-none absolute inset-0 bg-white transition-opacity duration-150", flash ? "opacity-80" : "opacity-0")}
        />

        {/* Camera not available */}
        {!live && !review && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            {starting ? (
              <p className="text-sm text-white/70">Opening camera…</p>
            ) : blocked ? (
              <>
                <p className="text-base font-semibold">Camera access is off</p>
                <p className="text-sm text-white/65">
                  Allow camera access in your browser, or use your phone&apos;s camera app instead.
                </p>
                <button
                  type="button"
                  onClick={() => nativeCameraRef.current?.click()}
                  className="h-12 rounded-full bg-white px-6 text-sm font-bold text-black"
                >
                  Open camera app
                </button>
                <button type="button" onClick={() => void start(facing)} className="text-sm font-semibold text-white/70 underline">
                  Try again
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            aria-label="Close camera"
            onClick={review ? retake : close}
            disabled={uploading}
            className="flex size-11 items-center justify-center rounded-full bg-black/40 backdrop-blur disabled:opacity-40"
          >
            <XIcon weight="bold" className="size-5" />
          </button>
          {mode === "collage" && !review && (
            <span className="rounded-full bg-black/45 px-3 py-1.5 text-xs font-bold backdrop-blur">
              {shots.length}/{QUICK_COLLAGE_MAX} · take {QUICK_COLLAGE_MIN} or more
            </span>
          )}
          {!review && (
            <button
              type="button"
              aria-label="Flip camera"
              onClick={() => void start(facing === "environment" ? "user" : "environment")}
              disabled={starting || !live}
              className="flex size-11 items-center justify-center rounded-full bg-black/40 backdrop-blur disabled:opacity-40"
            >
              <ArrowsClockwiseIcon weight="bold" className="size-5" />
            </button>
          )}
          {review && <span className="size-11" />}
        </div>

        {/* Photo review */}
        {review && (
          <div className="absolute inset-0 flex flex-col bg-black">
            <div className="relative min-h-0 flex-1">
              {review.file.type.startsWith("video/") ? (
                <video src={review.url} controls playsInline className="absolute inset-0 size-full object-contain" />
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={review.url} alt="Your photo" className="absolute inset-0 size-full object-contain" />
                  {framePreviewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={framePreviewUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-contain" />
                  )}
                </>
              )}
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                  <div className="relative size-20">
                    <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                      <circle
                        cx="18"
                        cy="18"
                        r="15.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        pathLength={100}
                        strokeDasharray="100"
                        strokeDashoffset={100 - (progress ?? 0)}
                        className="text-primary transition-[stroke-dashoffset]"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{progress}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* "Added" toast */}
        {toast && (
          <div className="pointer-events-none absolute inset-x-0 top-[max(5rem,calc(env(safe-area-inset-top)+4rem))] flex justify-center">
            <span className="guest-toast-in inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-black shadow-xl">
              <span className="flex size-5 items-center justify-center rounded-full bg-green-500 text-white">
                <CheckIcon weight="bold" className="size-3" />
              </span>
              {toast}
            </span>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="bg-black px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        {review ? (
          <div className="space-y-3">
            {error && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-center text-xs text-red-300">{error}</p>}
            {waitingForSignal && (
              <p role="status" className="rounded-xl bg-amber-500/15 px-3 py-2 text-center text-xs font-semibold text-amber-200">
                No signal. Keep the camera open and it sends by itself once you are back online.
              </p>
            )}
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption…"
              maxLength={300}
              disabled={uploading}
              className="h-11 w-full rounded-full border border-white/15 bg-white/10 px-4 text-sm text-white outline-none placeholder:text-white/45 focus:border-white/35"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={retake}
                disabled={uploading}
                className="h-12 flex-1 rounded-full border border-white/20 text-sm font-bold disabled:opacity-40"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={() => void share()}
                disabled={uploading}
                className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-60"
              >
                {uploading ? "Sharing…" : "Share to album"}
                {!uploading && <ArrowRightIcon weight="bold" className="size-4" />}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Collage tray */}
            {mode === "collage" && shots.length > 0 && (
              <div className="mb-3 flex items-center gap-2 overflow-x-auto">
                {shots.map((shot, i) => (
                  <div key={shot.url} className="guest-toast-in relative size-14 shrink-0 overflow-hidden rounded-xl ring-2 ring-white/80">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.url} alt={`Shot ${i + 1}`} className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove shot ${i + 1}`}
                      onClick={() => removeShot(shot.url)}
                      className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-black/70"
                    >
                      <XIcon weight="bold" className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label={mode === "photo" ? "Choose from library" : "Add photos from library"}
                onClick={() => libraryRef.current?.click()}
                disabled={preparing || (mode === "collage" && collageFull)}
                className="flex size-12 items-center justify-center rounded-xl border-2 border-white/80 bg-white/10 disabled:opacity-40"
              >
                <ImagesIcon weight="bold" className="size-5" />
              </button>

              <button
                type="button"
                aria-label="Take photo"
                onClick={(event) => (live ? capture(event.timeStamp) : nativeCameraRef.current?.click())}
                disabled={preparing || (mode === "collage" && collageFull)}
                className="guest-shutter-ring flex size-[4.75rem] items-center justify-center rounded-full border-[5px] border-white p-1 transition active:scale-90 disabled:opacity-40"
              >
                <span className="guest-shutter-dot block size-full rounded-full bg-white" />
              </button>

              {mode === "collage" ? (
                <button
                  type="button"
                  onClick={goCollage}
                  disabled={shots.length < QUICK_COLLAGE_MIN}
                  className="flex h-12 items-center gap-1 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:bg-white/15 disabled:text-white/50"
                >
                  Next
                  <ArrowRightIcon weight="bold" className="size-4" />
                </button>
              ) : (
                <span className="size-12" />
              )}
            </div>

            {/* Mode switch */}
            <div className="mt-4 flex justify-center gap-6 text-xs font-bold uppercase tracking-[0.14em]">
              {(uploadsEnabled ? (["photo", "collage"] as const) : (["collage"] as const)).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={cn("pb-1 transition-colors", mode === m ? "border-b-2 border-white text-white" : "text-white/50")}
                >
                  {m}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <input
        ref={libraryRef}
        type="file"
        accept={mode === "photo" ? "image/*,video/*,.heic,.heif" : "image/*,.heic,.heif"}
        multiple={mode === "collage"}
        className="sr-only"
        onChange={(e) => {
          void addPicked(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <input
        ref={nativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          void addPicked(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </div>
  );
}
