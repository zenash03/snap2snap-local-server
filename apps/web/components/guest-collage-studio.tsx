"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwiseIcon,
  CaretLeftIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  CropIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  FrameCornersIcon,
  ImagesIcon,
  MagicWandIcon,
  PlusIcon,
  ShareNetworkIcon,
  SquaresFourIcon,
  TrashIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { GuestCameraCapture } from "@/components/guest-camera-capture";
import {
  BACKGROUND_SWATCHES,
  COLLAGE_FILTERS,
  COLLAGE_LAYOUTS,
  COLLAGE_SIZES,
  DEFAULT_PLACEMENT,
  MAX_COLLAGE_PHOTOS,
  MAX_ZOOM,
  MIN_ZOOM,
  POLAROID_FOOTER,
  cellRects,
  collageFileName,
  collageFilter,
  collageLayout,
  collageShareText,
  collageSize,
  coverRect,
  filterCss,
  imageFrameIndex,
  isImageFrameStyle,
  panPlacement,
  photoArea,
  prefersDarkText,
  threadsShareUrl,
  zoomPlacement,
  type CellPlacement,
  type CollageLayout,
  type CollageSizeId,
  type FrameStyle,
} from "@/lib/collage";
import {
  canvasToJpeg,
  fetchImageAsObjectUrl,
  frameBackground,
  loadImage,
  renderCollage,
} from "@/lib/collage-render";
import {
  CollageFrameLayer,
  CollageFrameThumb,
  ImageFrameLayer,
  ImageFrameThumb,
} from "@/components/collage-frame-canvas";
import {
  FRAME_DESIGNS,
  isFrameDesign,
  resolveFontFamily,
  type FrameDesignId,
  type FrameDrawInput,
  type FrameFonts,
  type FramePalette,
} from "@/lib/collage-frames";
import { framePaletteFor, templateFontVar, themeToTemplate, type EventTemplate } from "@/lib/event-templates";
import { uploadGuestFile } from "@/lib/guest-upload-file";
import { looksLikeMedia, prepareUploadFile } from "@/lib/prepare-upload-files";
import { INSTAGRAM_WEB_URL, whatsAppShareUrl, xShareUrl } from "@/lib/share-links";
import { cn } from "@/lib/utils";

export type CollageAlbumPhoto = {
  id: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  url: string;
};

type StudioPhoto = {
  id: string;
  src: string;
  image: HTMLImageElement;
  albumId?: string;
};

type Cell = { photoId: string | null; placement: CellPlacement };

type Tool = "layout" | "filter" | "frame" | "size";

type GuestCollageStudioProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  eventName: string;
  /** Second line of the polaroid caption, e.g. the event date. */
  eventSubtitle?: string;
  eventUrl: string;
  /** Photos already loaded on the event page. Empty when album photos may not be reused. */
  albumPhotos: CollageAlbumPhoto[];
  /** Album photo to place in the first cell when the studio opens. */
  initialAlbumPhotoId?: string | null;
  /** Photos (e.g. from the quick camera) to lay out when the studio opens. */
  initialFiles?: File[] | null;
  framePreviewUrl?: string | null;
  /** The event's design template: decides the themed frames on offer. */
  template?: EventTemplate;
  uploadsEnabled: boolean;
  guestId: string;
  guestName: string;
  onUploaded?: () => void;
};

const DEFAULT_TEMPLATE = themeToTemplate(null);

/** Fonts a template's frames use, read from the page's next/font variables. */
function templateFonts(template: EventTemplate): FrameFonts {
  const cssVar = (font: EventTemplate["headingFont"]) => templateFontVar(font).slice(4, -1); // "var(--x)" → "--x"
  return {
    heading: resolveFontFamily(cssVar(template.headingFont), "serif"),
    body: resolveFontFamily(cssVar(template.bodyFont), "sans-serif"),
  };
}

/** The first collage size an image frame has an image for (story first). */
function firstImageSize(frame: EventTemplate["imageFrames"][number]): CollageSizeId {
  return COLLAGE_SIZES.find((option) => frame.images[option.id])?.id ?? "story";
}

/** A layout with exactly enough cells for this many photos. */
function layoutIdForCount(count: number) {
  if (count <= 1) return "single";
  if (count === 2) return "split-rows";
  if (count === 3) return "big-left";
  if (count === 4) return "grid-4";
  return "grid-6";
}

const emptyCells = (): Cell[] =>
  Array.from({ length: MAX_COLLAGE_PHOTOS }, () => ({ photoId: null, placement: DEFAULT_PLACEMENT }));

let photoSeq = 0;
const nextPhotoId = () => `p${Date.now()}-${photoSeq++}`;

const TOOLS: { id: Tool; label: string; icon: typeof SquaresFourIcon }[] = [
  { id: "layout", label: "Layout", icon: SquaresFourIcon },
  { id: "filter", label: "Filter", icon: MagicWandIcon },
  { id: "frame", label: "Frame", icon: FrameCornersIcon },
  { id: "size", label: "Size", icon: CropIcon },
];

const CORNER_RADIUS = 28;

function canShareFiles(file: File | null) {
  if (!file || typeof navigator === "undefined") return false;
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function LayoutIcon({ layout, active }: { layout: CollageLayout; active: boolean }) {
  return (
    <svg viewBox="0 0 40 50" className="h-12 w-10" aria-hidden="true">
      {layout.cells.map((cell, index) => (
        <rect
          key={index}
          x={cell.x * 40 + 1.5}
          y={cell.y * 50 + 1.5}
          width={cell.w * 40 - 3}
          height={cell.h * 50 - 3}
          rx={2.5}
          className={active ? "fill-[#c6f432]" : "fill-white/25"}
        />
      ))}
    </svg>
  );
}

/** Instagram, WhatsApp, Threads and X marks for the share tiles. */
function BrandMark({ brand }: { brand: "instagram" | "whatsapp" | "threads" | "x" }) {
  if (brand === "instagram") {
    return (
      <span className="flex size-14 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_110%,#fdf497_0,#fd5949_45%,#d6249f_70%,#285AEB_100%)] text-white">
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
          <path
            fill="currentColor"
            d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm8 1.8H8A3.2 3.2 0 0 0 4.8 8v8A3.2 3.2 0 0 0 8 19.2h8A3.2 3.2 0 0 0 19.2 16V8A3.2 3.2 0 0 0 16 4.8ZM12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2Zm0 1.6A2.2 2.2 0 1 0 14.2 12 2.2 2.2 0 0 0 12 9.8Zm4.35-2.55a.9.9 0 1 1-.9.9.9.9 0 0 1 .9-.9Z"
          />
        </svg>
      </span>
    );
  }
  if (brand === "whatsapp") {
    return (
      <span className="flex size-14 items-center justify-center rounded-2xl bg-[#25D366] text-white">
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.4a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 14.15c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.12.1-1.81-.11-.41-.13-.95-.31-1.64-.61-2.88-1.25-4.76-4.15-4.9-4.34-.14-.2-1.16-1.54-1.16-2.94 0-1.4.73-2.09 1-2.37.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.14.31-.28.48-.14.17-.3.37-.42.5-.14.14-.28.29-.12.56.16.27.7 1.16 1.5 1.88 1.03.92 1.9 1.2 2.17 1.34.27.13.43.11.59-.07.16-.17.68-.79.86-1.06.18-.27.36-.23.6-.14.24.1 1.53.72 1.79.85.26.13.44.2.5.31.07.11.07.64-.17 1.32Z"
          />
        </svg>
      </span>
    );
  }
  if (brand === "threads") {
    return (
      <span className="flex size-14 items-center justify-center rounded-2xl bg-black text-white ring-1 ring-white/15">
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
          <path
            fill="currentColor"
            d="M16.7 11.1c-.1 0-.2-.1-.3-.1-.2-3-1.8-4.7-4.6-4.7h-.1c-1.6 0-3 .7-3.8 2l1.5 1c.6-.9 1.6-1.1 2.3-1.1 1 0 1.7.3 2.1.9.3.4.5 1 .6 1.7-.8-.1-1.6-.2-2.5-.1-2.5.1-4.1 1.6-4 3.6.1 1 .6 1.9 1.4 2.4.7.5 1.6.7 2.6.6 1.3-.1 2.3-.6 3-1.5.5-.7.9-1.6 1-2.7.6.4 1.1.9 1.3 1.5.4 1 .4 2.7-1 4.1-1.2 1.2-2.7 1.7-4.9 1.7-2.5 0-4.4-.8-5.6-2.4C4.6 16.5 4 14.6 4 12s.6-4.5 1.8-6c1.2-1.6 3.1-2.4 5.6-2.4 2.5 0 4.4.8 5.7 2.4.6.8 1.1 1.8 1.4 2.9l1.8-.5c-.4-1.4-1-2.6-1.8-3.6C16.8 2.8 14.5 1.8 11.4 1.8 8.4 1.8 6 2.8 4.5 4.8 3.1 6.6 2.3 9 2.3 12s.8 5.4 2.2 7.2c1.6 2 3.9 3 6.9 3 2.7 0 4.6-.7 6.1-2.2 2-2 2-4.6 1.3-6.2-.4-1.1-1.3-2-2.5-2.6Zm-4.4 4.6c-1.1.1-2.2-.4-2.2-1.4 0-.8.6-1.6 2.3-1.7h.6c.6 0 1.2.1 1.7.2-.2 2.4-1.3 2.8-2.4 2.9Z"
          />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex size-14 items-center justify-center rounded-2xl bg-black text-white ring-1 ring-white/15">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
        <path
          fill="currentColor"
          d="M14.7 10.3 21.4 3h-1.6l-5.8 6.4L9.2 3H3.4l7 10.1L3.4 21h1.6l6.2-6.8 4.9 6.8h5.8l-7.2-10.7Zm-2.2 2.4-.7-1L5.6 4.2h2.4l4.6 6.5.7 1 6 8.4h-2.4l-4.4-6.4Z"
        />
      </svg>
    </span>
  );
}

export function GuestCollageStudio({
  open,
  onOpenChange,
  slug,
  eventName,
  eventSubtitle,
  eventUrl,
  albumPhotos,
  initialAlbumPhotoId = null,
  initialFiles = null,
  framePreviewUrl = null,
  template = DEFAULT_TEMPLATE,
  uploadsEnabled,
  guestId,
  guestName,
  onUploaded,
}: GuestCollageStudioProps) {
  // ── Design state ──
  const [frameStyle, setFrameStyle] = useState<FrameStyle>(() => template.frameOrder[0] ?? "clean");
  // Story unless the first frame is an image frame made only for other sizes.
  const [sizeId, setSizeId] = useState<CollageSizeId>(() => {
    const first = template.imageFrames[imageFrameIndex(template.frameOrder[0] ?? "clean")];
    return first && !first.images.story ? firstImageSize(first) : "story";
  });
  const [layoutId, setLayoutId] = useState("grid-4");
  const [filterId, setFilterId] = useState(() => collageFilter(template.defaultFilter).id);
  const [spacing, setSpacing] = useState(16);
  const [rounded, setRounded] = useState(false);
  const [background, setBackground] = useState(BACKGROUND_SWATCHES[0]);
  const [showLabel, setShowLabel] = useState(true);
  const [photos, setPhotos] = useState<Record<string, StudioPhoto>>({});
  const [cells, setCells] = useState<Cell[]>(emptyCells);
  const [selected, setSelected] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>("layout");

  // ── Picker ──
  const [pickerTarget, setPickerTarget] = useState<number | null>(null);
  const [pickerTab, setPickerTab] = useState<"album" | "camera">(albumPhotos.length ? "album" : "camera");
  const [loadingAlbumId, setLoadingAlbumId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const libraryRef = useRef<HTMLInputElement>(null);

  // ── Event frame ──
  const [frameImage, setFrameImage] = useState<HTMLImageElement | null>(null);
  // Theme image frames, by URL, once loaded as same-origin images.
  const [themeFrameImages, setThemeFrameImages] = useState<Record<string, HTMLImageElement>>({});
  const themeFrameLoads = useRef(new Map<string, Promise<HTMLImageElement | null>>());

  // ── Share step ──
  const [step, setStep] = useState<"edit" | "share">("edit");
  const [rendering, setRendering] = useState(false);
  const [result, setResult] = useState<{ file: File; url: string } | null>(null);
  const [customCaption, setCustomCaption] = useState<string | null>(null);
  const caption = customCaption ?? collageShareText(eventName, eventUrl);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ status: "idle" | "uploading" | "done" | "error"; progress: number; error?: string }>({
    status: "idle",
    progress: 0,
  });

  const urlsRef = useRef<Set<string>>(new Set());
  const initialAppliedRef = useRef<string | null>(null);
  const initialFilesRef = useRef<File[] | null>(null);

  const layout = collageLayout(layoutId);
  const filter = collageFilter(filterId);
  const baseSize = collageSize(sizeId);
  const eventFrameAvailable = Boolean(frameImage);
  const imageFrameDef = template.imageFrames[imageFrameIndex(frameStyle)] ?? null;
  const imageFrameForSize = imageFrameDef?.images[sizeId] ?? null;
  const activeFrame: FrameStyle =
    (frameStyle === "event" && !frameImage) || (isImageFrameStyle(frameStyle) && !imageFrameForSize)
      ? "clean"
      : frameStyle;
  const activeImageFrame = isImageFrameStyle(activeFrame) && imageFrameDef && imageFrameForSize
    ? { ...imageFrameForSize, def: imageFrameDef }
    : null;
  // An image frame can paint its own colour behind the photos.
  const canvasBackground = activeImageFrame?.def.background ?? background;
  const canvasSize = useMemo(() => {
    if (activeFrame === "event" && frameImage) {
      return {
        width: 1080,
        height: Math.round((1080 * frameImage.naturalHeight) / frameImage.naturalWidth),
      };
    }
    return { width: baseSize.width, height: baseSize.height };
  }, [activeFrame, frameImage, baseSize.width, baseSize.height]);

  // Latest values for async handlers (photos finish loading after an await).
  const cellsRef = useRef(cells);
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    cellsRef.current = cells;
    layoutRef.current = layout;
  });

  const visibleCells = cells.slice(0, layout.cells.length);
  const filledCount = visibleCells.filter((cell) => cell.photoId && photos[cell.photoId]).length;
  const designFrame = isFrameDesign(activeFrame) ? activeFrame : null;
  // Themed frames always carry the event name and date.
  const label =
    showLabel || designFrame || activeImageFrame?.def.text ? { title: eventName, subtitle: eventSubtitle } : null;
  // The palette of the selected themed frame (theme colours plus the frame's overrides).
  const framePalette = useMemo<FramePalette>(
    () => framePaletteFor(template, designFrame ?? template.frames[0] ?? "band"),
    [template, designFrame]
  );
  const frameTagline = designFrame ? template.frameOptions[designFrame]?.tagline : undefined;
  // Read once the studio is open (fonts come from the page's CSS variables).
  const frameFonts = useMemo(
    () => (open ? templateFonts(template) : { heading: "serif", body: "sans-serif" }),
    [open, template]
  );
  const radius = rounded ? CORNER_RADIUS : 0;

  const track = (url: string) => {
    urlsRef.current.add(url);
    return url;
  };

  const resetAll = useCallback(() => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current.clear();
    setPhotos({});
    setCells(emptyCells());
    setSelected(null);
    setPickerTarget(null);
    setStep("edit");
    setResult(null);
    setShareNotice(null);
    setNotice(null);
    setUpload({ status: "idle", progress: 0 });
    setFrameImage(null);
    setThemeFrameImages({});
    themeFrameLoads.current.clear();
    setCustomCaption(null);
    initialAppliedRef.current = null;
    initialFilesRef.current = null;
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // Load the event's frame overlay once (same-origin blob so the canvas stays exportable).
  useEffect(() => {
    if (!open || !framePreviewUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(framePreviewUrl, { credentials: "include" });
        if (!response.ok) return;
        const src = track(URL.createObjectURL(await response.blob()));
        const image = await loadImage(src);
        if (!cancelled) setFrameImage(image);
      } catch {
        // The event frame is optional; the other frame styles still work.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, framePreviewUrl]);

  // Theme image frames: bundled files load directly; uploads come through as
  // same-origin blobs so the canvas stays exportable.
  const loadThemeFrame = useCallback((url: string) => {
    let load = themeFrameLoads.current.get(url);
    if (!load) {
      load = (async () => {
        try {
          const src = url.startsWith("/") ? url : track(await fetchImageAsObjectUrl(url));
          const image = await loadImage(src);
          setThemeFrameImages((prev) => ({ ...prev, [url]: image }));
          return image;
        } catch {
          themeFrameLoads.current.delete(url);
          return null;
        }
      })();
      themeFrameLoads.current.set(url, load);
    }
    return load;
  }, []);

  useEffect(() => {
    if (!open) return;
    for (const frame of template.imageFrames) {
      for (const image of Object.values(frame.images)) if (image) void loadThemeFrame(image.url);
    }
  }, [open, template, loadThemeFrame]);

  const chooseImageFrame = (key: `image:${number}`) => {
    const frame = template.imageFrames[imageFrameIndex(key)];
    if (!frame) return;
    setFrameStyle(key);
    if (!frame.images[sizeId]) setSizeId(firstImageSize(frame));
  };

  // ── Adding photos ──

  const placePhotos = (newPhotos: StudioPhoto[], startAt: number) => {
    if (!newPhotos.length) return;
    setPhotos((prev) => {
      const next = { ...prev };
      newPhotos.forEach((photo) => (next[photo.id] = photo));
      return next;
    });

    const next = [...cellsRef.current];
    const queue = [...newPhotos];
    const count = layoutRef.current.cells.length;
    // The tapped cell first, then the other empty cells in order.
    const order = [startAt, ...Array.from({ length: count }, (_, i) => i).filter((i) => i !== startAt)];
    for (const index of order) {
      if (!queue.length) break;
      if (index !== startAt && next[index].photoId) continue;
      next[index] = { photoId: queue.shift()!.id, placement: DEFAULT_PLACEMENT };
    }
    cellsRef.current = next;
    setCells(next);
    // Keep the picker open while the layout still has empty cells, like Instagram's layout flow.
    setPickerTarget(order.find((i) => !next[i].photoId) ?? null);
  };

  const addDeviceFiles = async (files: File[]) => {
    if (pickerTarget === null || !files.length) return;
    const target = pickerTarget;
    const images = files.filter((file) => looksLikeMedia(file) && !file.type.startsWith("video/"));
    setNotice(images.length < files.length ? "Only photos can be used in a collage." : null);
    if (!images.length) return;

    setAdding(true);
    const added: StudioPhoto[] = [];
    try {
      for (const file of images.slice(0, layout.cells.length)) {
        try {
          const prepared = await prepareUploadFile(file);
          const src = track(URL.createObjectURL(prepared));
          added.push({ id: nextPhotoId(), src, image: await loadImage(src) });
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "Couldn't read this photo.");
        }
      }
    } finally {
      setAdding(false);
    }
    placePhotos(added, target);
  };

  const addAlbumPhoto = async (photo: CollageAlbumPhoto, target: number) => {
    setLoadingAlbumId(photo.id);
    setNotice(null);
    try {
      const src = track(await fetchImageAsObjectUrl(photo.previewUrl ?? photo.url));
      const image = await loadImage(src);
      placePhotos([{ id: nextPhotoId(), src, image, albumId: photo.id }], target);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't load this photo.");
    } finally {
      setLoadingAlbumId(null);
    }
  };

  // Start with the photo the guest opened the studio from.
  useEffect(() => {
    if (!open || !initialAlbumPhotoId || initialAppliedRef.current === initialAlbumPhotoId) return;
    const photo = albumPhotos.find((p) => p.id === initialAlbumPhotoId);
    if (!photo) return;
    initialAppliedRef.current = initialAlbumPhotoId;
    queueMicrotask(() => void addAlbumPhoto(photo, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialAlbumPhotoId]);

  // Start with the shots handed over by the quick camera, in a layout that fits them.
  useEffect(() => {
    if (!open || !initialFiles?.length || initialFilesRef.current === initialFiles) return;
    initialFilesRef.current = initialFiles;
    const files = initialFiles.slice(0, MAX_COLLAGE_PHOTOS);
    queueMicrotask(() => {
      setLayoutId(layoutIdForCount(files.length));
      void (async () => {
        setAdding(true);
        const added: StudioPhoto[] = [];
        try {
          for (const file of files) {
            try {
              const src = track(URL.createObjectURL(file));
              added.push({ id: nextPhotoId(), src, image: await loadImage(src) });
            } catch {
              setNotice("Couldn't read one of the photos.");
            }
          }
        } finally {
          setAdding(false);
        }
        placePhotos(added, 0);
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  const updateCell = (index: number, changes: Partial<Cell>) =>
    setCells((prev) => prev.map((cell, i) => (i === index ? { ...cell, ...changes } : cell)));

  const removeCellPhoto = (index: number) => {
    updateCell(index, { photoId: null, placement: DEFAULT_PLACEMENT });
    setSelected(null);
  };

  const openPicker = (index: number) => {
    setSelected(null);
    setNotice(null);
    setPickerTab(albumPhotos.length ? "album" : "camera");
    setPickerTarget(index);
  };

  // ── Preview sizing ──
  // A callback ref: the dialog content mounts in a portal after the first render.
  const [stageNode, setStageNode] = useState<HTMLDivElement | null>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    if (!stageNode) return;
    const measure = () => setStage({ w: stageNode.clientWidth, h: stageNode.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stageNode);
    return () => observer.disconnect();
  }, [stageNode]);

  const scale = stage.w && stage.h ? Math.min(stage.w / canvasSize.width, stage.h / canvasSize.height) : 0;
  const previewW = canvasSize.width * scale;
  const previewH = canvasSize.height * scale;
  const geometry = {
    width: canvasSize.width,
    height: canvasSize.height,
    layout,
    spacing,
    frameStyle: activeFrame,
    imageArea: activeImageFrame?.area,
  };
  const rects = cellRects(geometry);
  const frameInput: FrameDrawInput | null = designFrame
    ? {
        id: designFrame,
        width: canvasSize.width,
        height: canvasSize.height,
        palette: framePalette,
        fonts: frameFonts,
        text: { title: eventName, subtitle: eventSubtitle },
        area: photoArea(geometry),
        tagline: frameTagline,
      }
    : null;

  // ── Gestures: drag to reposition, pinch / wheel to zoom ──
  const gesture = useRef<{
    index: number;
    pointers: Map<number, { x: number; y: number }>;
    moved: boolean;
    startDistance: number;
    startZoom: number;
  } | null>(null);

  const onCellPointerDown = (index: number, event: React.PointerEvent<HTMLDivElement>) => {
    const cell = cells[index];
    if (!cell.photoId || !photos[cell.photoId]) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const current = gesture.current?.index === index ? gesture.current : null;
    const pointers = current?.pointers ?? new Map();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.values()];
    gesture.current = {
      index,
      pointers,
      moved: current?.moved ?? false,
      startDistance: points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0,
      startZoom: cell.placement.zoom,
    };
  };

  const onCellPointerMove = (index: number, event: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.index !== index || !g.pointers.has(event.pointerId)) return;
    const cell = cells[index];
    const photo = cell.photoId ? photos[cell.photoId] : null;
    if (!photo) return;
    const last = g.pointers.get(event.pointerId)!;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    g.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (Math.abs(dx) + Math.abs(dy) > 0.5) g.moved = true;

    const rect = rects[index];
    if (g.pointers.size >= 2) {
      const [a, b] = [...g.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.startDistance > 0) {
        updateCell(index, { placement: zoomPlacement(cell.placement, (g.startZoom * distance) / g.startDistance) });
      }
      return;
    }
    updateCell(index, {
      placement: panPlacement(
        cell.placement,
        dx,
        dy,
        photo.image.naturalWidth,
        photo.image.naturalHeight,
        rect.w * scale,
        rect.h * scale
      ),
    });
  };

  const onCellPointerUp = (index: number, event: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.index !== index) return;
    g.pointers.delete(event.pointerId);
    if (g.pointers.size === 0) {
      if (!g.moved) setSelected((current) => (current === index ? null : index));
      else setSelected(index);
      gesture.current = null;
    } else {
      const cell = cells[index];
      g.startZoom = cell.placement.zoom;
      g.startDistance = 0;
    }
  };

  const onCellWheel = (index: number, event: React.WheelEvent<HTMLDivElement>) => {
    const cell = cells[index];
    if (!cell.photoId) return;
    updateCell(index, { placement: zoomPlacement(cell.placement, cell.placement.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08)) });
  };

  // ── Export & share ──

  const goToShare = async () => {
    if (!filledCount) return;
    setRendering(true);
    setShareNotice(null);
    try {
      if ((designFrame || activeImageFrame?.def.text) && document.fonts) {
        await Promise.all([
          document.fonts.load(`italic 600 40px ${frameFonts.heading}`),
          document.fonts.load(`700 40px ${frameFonts.heading}`),
          document.fonts.load(`700 40px ${frameFonts.body}`),
        ]).catch(() => undefined);
      }
      const imageFrameImage = activeImageFrame
        ? (themeFrameImages[activeImageFrame.url] ?? (await loadThemeFrame(activeImageFrame.url)))
        : null;
      if (activeImageFrame && !imageFrameImage) throw new Error("Couldn't load this frame. Try another one.");
      const canvas = renderCollage({
        width: canvasSize.width,
        height: canvasSize.height,
        layout,
        cells: visibleCells.map((cell) => ({
          image: cell.photoId ? (photos[cell.photoId]?.image ?? null) : null,
          placement: cell.placement,
        })),
        spacing,
        radius,
        background: canvasBackground,
        frameStyle: activeFrame,
        filter,
        frameImage,
        label,
        design: designFrame ? { palette: framePalette, fonts: frameFonts, tagline: frameTagline } : null,
        imageFrame: activeImageFrame
          ? { image: imageFrameImage, area: activeImageFrame.area, fonts: frameFonts, text: activeImageFrame.def.text ?? null }
          : null,
      });
      const blob = await canvasToJpeg(canvas);
      if (result) {
        URL.revokeObjectURL(result.url);
        urlsRef.current.delete(result.url);
      }
      const file = new File([blob], collageFileName(eventName), { type: "image/jpeg" });
      setResult({ file, url: track(URL.createObjectURL(blob)) });
      setUpload({ status: "idle", progress: 0 });
      setStep("share");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create the collage.");
    } finally {
      setRendering(false);
    }
  };

  const nativeShareAvailable = canShareFiles(result?.file ?? null);

  const saveImage = () => {
    if (!result) return;
    const link = document.createElement("a");
    link.href = result.url;
    link.download = result.file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      return true;
    } catch {
      return false;
    }
  };

  const nativeShare = async (withText = true) => {
    if (!result) return;
    try {
      await navigator.share({
        files: [result.file],
        title: eventName,
        ...(withText ? { text: caption } : {}),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareNotice("Sharing didn't work here. Save the image and post it from the app instead.");
    }
  };

  const shareTo = async (app: "instagram" | "whatsapp" | "threads" | "x") => {
    if (!result) return;
    if (nativeShareAvailable) {
      // Instagram drops shared text, so copy it for pasting as the caption.
      if (app === "instagram") await copyCaption();
      await nativeShare(app !== "instagram");
      if (app === "instagram") setShareNotice("Pick Instagram in the share menu. Your caption is copied — paste it in your post.");
      return;
    }

    // Desktop and older browsers can't hand an image to another app: save it, then open the app.
    const target =
      app === "whatsapp"
        ? whatsAppShareUrl(caption)
        : app === "x"
          ? xShareUrl(caption)
          : app === "threads"
            ? threadsShareUrl(caption)
            : INSTAGRAM_WEB_URL;
    window.open(target, "_blank", "noopener,noreferrer");
    saveImage();
    const copied = app === "instagram" ? await copyCaption() : false;
    setShareNotice(
      app === "instagram"
        ? `Image saved. Upload it in Instagram${copied ? " and paste the copied caption" : ""}.`
        : "Image saved. Attach it to your post — the caption is already filled in."
    );
  };

  const addToAlbum = async () => {
    if (!result || upload.status === "uploading") return;
    setUpload({ status: "uploading", progress: 0 });
    try {
      await uploadGuestFile({
        slug,
        file: result.file,
        guestName,
        guestId,
        caption: "Collage",
        onProgress: (progress) => setUpload({ status: "uploading", progress }),
      });
      setUpload({ status: "done", progress: 100 });
      onUploaded?.();
    } catch (error) {
      setUpload({
        status: "error",
        progress: 0,
        error: error instanceof Error && error.message ? error.message : "Upload failed.",
      });
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (upload.status === "uploading") return;
    const hasWork = Object.keys(photos).length > 0 && step === "edit";
    if (hasWork && !window.confirm("Discard this collage?")) return;
    resetAll();
    onOpenChange(false);
  };

  const selectedCell = selected !== null ? cells[selected] : null;
  const selectedPhoto = selectedCell?.photoId ? photos[selectedCell.photoId] : null;
  const darkOnBackground = prefersDarkText(frameInput ? frameBackground(frameInput) : canvasBackground);
  const footerPx = Math.round(canvasSize.height * POLAROID_FOOTER) * scale;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-[#0b0913] p-0 text-white ring-0 sm:max-w-none"
      >
        {/* ── Top bar ── */}
        <div className="flex items-center justify-between gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          {step === "edit" ? (
            <button
              type="button"
              aria-label="Close"
              className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"
              onClick={() => handleOpenChange(false)}
            >
              <XIcon weight="bold" className="size-6" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Back to editing"
              className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"
              onClick={() => {
                setStep("edit");
                setShareNotice(null);
              }}
              disabled={upload.status === "uploading"}
            >
              <CaretLeftIcon weight="bold" className="size-6" />
            </button>
          )}
          {/* The editor looks the same in every theme, so its title keeps the app font. */}
          <DialogTitle className="text-base font-bold tracking-tight" style={{ fontFamily: "var(--ff-fredoka)" }}>
            {step === "edit" ? "Create collage" : "Share your collage"}
          </DialogTitle>
          {step === "edit" ? (
            <button
              type="button"
              className="h-10 rounded-full bg-[#c6f432] px-5 text-sm font-bold text-neutral-950 transition hover:bg-[#d4ff4a] disabled:opacity-40"
              disabled={!filledCount || rendering}
              onClick={() => void goToShare()}
            >
              {rendering ? "Saving…" : "Next"}
            </button>
          ) : (
            <button
              type="button"
              className="h-10 rounded-full px-4 text-sm font-semibold text-white/80 hover:bg-white/10"
              onClick={() => handleOpenChange(false)}
              disabled={upload.status === "uploading"}
            >
              Done
            </button>
          )}
        </div>

        {step === "edit" ? (
          <>
            {/* ── Canvas preview ── */}
            <div
              ref={setStageNode}
              className="relative mx-4 my-2 flex min-h-0 flex-1 items-center justify-center"
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) setSelected(null);
              }}
            >
              {scale > 0 && (
                <div
                  className="relative overflow-hidden shadow-2xl shadow-black/50"
                  style={{ width: previewW, height: previewH, background: canvasBackground }}
                >
                  {frameInput && <CollageFrameLayer pass="under" input={frameInput} scale={scale} />}
                  {rects.map((rect, index) => {
                    const cell = cells[index];
                    const photo = cell.photoId ? photos[cell.photoId] : null;
                    const w = rect.w * scale;
                    const h = rect.h * scale;
                    const placed = photo
                      ? coverRect(photo.image.naturalWidth, photo.image.naturalHeight, w, h, cell.placement)
                      : null;
                    const isSelected = selected === index;
                    return (
                      <div
                        key={`${layout.id}-${index}`}
                        role="button"
                        tabIndex={0}
                        aria-label={photo ? `Photo ${index + 1}. Drag to move, pinch to zoom.` : `Add photo ${index + 1}`}
                        className={cn(
                          "absolute touch-none overflow-hidden outline-none select-none",
                          photo ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                          !photo && (darkOnBackground ? "bg-black/[0.07]" : "bg-white/[0.09]")
                        )}
                        style={{
                          left: rect.x * scale,
                          top: rect.y * scale,
                          width: w,
                          height: h,
                          borderRadius: radius * scale,
                        }}
                        onClick={() => {
                          if (!photo) openPicker(index);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            if (photo) setSelected(index);
                            else openPicker(index);
                          }
                        }}
                        onPointerDown={(event) => onCellPointerDown(index, event)}
                        onPointerMove={(event) => onCellPointerMove(index, event)}
                        onPointerUp={(event) => onCellPointerUp(index, event)}
                        onPointerCancel={(event) => onCellPointerUp(index, event)}
                        onWheel={(event) => onCellWheel(index, event)}
                      >
                        {photo && placed ? (
                          <>
                            <img
                              src={photo.src}
                              alt=""
                              draggable={false}
                              className="pointer-events-none absolute max-w-none"
                              style={{
                                left: placed.x,
                                top: placed.y,
                                width: placed.w,
                                height: placed.h,
                                filter: filterCss(filter),
                              }}
                            />
                            {filter.tint && (
                              <div className="pointer-events-none absolute inset-0" style={{ background: filter.tint }} />
                            )}
                          </>
                        ) : (
                          <div
                            className={cn(
                              "flex size-full flex-col items-center justify-center gap-1",
                              darkOnBackground ? "text-black/45" : "text-white/60"
                            )}
                          >
                            <span
                              className={cn(
                                "flex size-9 items-center justify-center rounded-full",
                                darkOnBackground ? "bg-black/10" : "bg-white/15"
                              )}
                            >
                              <PlusIcon weight="bold" className="size-5" />
                            </span>
                          </div>
                        )}
                        {isSelected && (
                          <div
                            className="pointer-events-none absolute inset-0 ring-[3px] ring-[#c6f432] ring-inset"
                            style={{ borderRadius: radius * scale }}
                          />
                        )}
                      </div>
                    );
                  })}

                  {activeFrame === "polaroid" && (
                    <div
                      className={cn(
                        "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-center px-[7%] text-center",
                        darkOnBackground ? "text-[#16131f]" : "text-white"
                      )}
                      style={{ height: footerPx }}
                    >
                      {label && (
                        <>
                          <p className="w-full truncate font-bold leading-tight" style={{ fontSize: footerPx * 0.26 }}>
                            {label.title}
                          </p>
                          {label.subtitle && (
                            <p className="w-full truncate font-medium opacity-60" style={{ fontSize: footerPx * 0.156 }}>
                              {label.subtitle}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {activeFrame === "clean" && label && (
                    <div
                      className="pointer-events-none absolute inset-x-0 flex justify-center"
                      style={{ bottom: Math.max(spacing, canvasSize.height * 0.035) * scale }}
                    >
                      <span
                        className="max-w-[70%] truncate rounded-full bg-[#0b0913]/70 font-bold text-white"
                        style={{
                          fontSize: canvasSize.width * 0.032 * scale,
                          padding: `${canvasSize.width * 0.017 * scale}px ${canvasSize.width * 0.029 * scale}px`,
                        }}
                      >
                        {label.title}
                      </span>
                    </div>
                  )}

                  {frameInput && <CollageFrameLayer pass="over" input={frameInput} scale={scale} />}
                  {activeImageFrame && (
                    <ImageFrameLayer
                      scale={scale}
                      input={{
                        image: themeFrameImages[activeImageFrame.url] ?? null,
                        width: canvasSize.width,
                        height: canvasSize.height,
                        fonts: frameFonts,
                        text: { title: eventName, subtitle: eventSubtitle },
                        style: activeImageFrame.def.text ?? null,
                      }}
                    />
                  )}

                  {activeFrame === "event" && frameImage && (
                    <img src={frameImage.src} alt="" className="pointer-events-none absolute inset-0 size-full" />
                  )}
                </div>
              )}
            </div>

            {notice && (
              <p className="mx-4 mb-2 rounded-2xl bg-amber-500/10 px-3.5 py-2 text-xs text-amber-400">{notice}</p>
            )}

            {/* ── Bottom panel ── */}
            <div className="border-t border-white/10 bg-[#14111f] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {selectedPhoto && selected !== null ? (
                <div className="space-y-3 px-4 pt-3 pb-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-white/60">Zoom</span>
                    <input
                      type="range"
                      aria-label="Zoom"
                      min={MIN_ZOOM}
                      max={MAX_ZOOM}
                      step={0.01}
                      value={cells[selected].placement.zoom}
                      onChange={(event) =>
                        updateCell(selected, {
                          placement: zoomPlacement(cells[selected].placement, Number(event.target.value)),
                        })
                      }
                      className="h-1 flex-1 accent-[#c6f432]"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: "Replace", icon: ImagesIcon, action: () => openPicker(selected) },
                      {
                        label: "Reset",
                        icon: ArrowCounterClockwiseIcon,
                        action: () => updateCell(selected, { placement: DEFAULT_PLACEMENT }),
                      },
                      { label: "Remove", icon: TrashIcon, action: () => removeCellPhoto(selected) },
                      { label: "Done", icon: CheckCircleIcon, action: () => setSelected(null) },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.action}
                        className="flex flex-col items-center gap-1 rounded-2xl py-2 text-[11px] font-medium text-white/80 hover:bg-white/10"
                      >
                        <item.icon weight="bold" className="size-5" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-center text-[11px] text-white/45">Drag the photo to move it. Pinch or scroll to zoom.</p>
                </div>
              ) : (
                <>
                  <div
                    className={cn(
                      "h-[128px] overflow-y-hidden px-4 pt-3",
                      tool === "frame" ? "overflow-x-hidden" : "overflow-x-auto"
                    )}
                  >
                    {tool === "layout" && (
                      <div className="flex gap-2.5">
                        {COLLAGE_LAYOUTS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            aria-label={option.label}
                            aria-pressed={option.id === layoutId}
                            onClick={() => {
                              setLayoutId(option.id);
                              setSelected(null);
                            }}
                            className={cn(
                              "flex shrink-0 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-[11px]",
                              option.id === layoutId ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5"
                            )}
                          >
                            <LayoutIcon layout={option} active={option.id === layoutId} />
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {tool === "filter" && (
                      <div className="flex gap-2.5">
                        {COLLAGE_FILTERS.map((option) => {
                          const sample = visibleCells.map((c) => (c.photoId ? photos[c.photoId] : null)).find(Boolean);
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={option.id === filterId}
                              onClick={() => setFilterId(option.id)}
                              className={cn(
                                "flex shrink-0 flex-col items-center gap-1.5 text-[11px]",
                                option.id === filterId ? "font-semibold text-white" : "text-white/55"
                              )}
                            >
                              <span
                                className={cn(
                                  "relative block size-16 overflow-hidden rounded-xl bg-gradient-to-br from-[#f7b267] via-[#f25c54] to-[#7c5cff]",
                                  option.id === filterId && "ring-2 ring-[#c6f432] ring-offset-2 ring-offset-[#14111f]"
                                )}
                              >
                                {sample && (
                                  <img
                                    src={sample.src}
                                    alt=""
                                    className="size-full object-cover"
                                    style={{ filter: filterCss(option) }}
                                  />
                                )}
                                {!sample && (
                                  <span className="absolute inset-0" style={{ filter: filterCss(option) }} />
                                )}
                                {option.tint && <span className="absolute inset-0" style={{ background: option.tint }} />}
                              </span>
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {tool === "frame" && (
                      <div className="flex flex-col gap-3">
                        {(template.frames.length > 0 || template.imageFrames.length > 0) && (
                          <div className="-mx-4 flex items-start gap-2.5 overflow-x-auto px-4 pb-0.5">
                            {template.frameOrder.map((entry) => {
                              const frame = isImageFrameStyle(entry) ? template.imageFrames[imageFrameIndex(entry)] : null;
                              if (!frame) {
                                const id = entry as FrameDesignId;
                                return (
                                  <button
                                    key={id}
                                    type="button"
                                    aria-pressed={activeFrame === id}
                                    onClick={() => setFrameStyle(id)}
                                    className={cn(
                                      "flex shrink-0 flex-col items-center gap-1 rounded-xl p-1 text-[11px]",
                                      activeFrame === id ? "bg-white/10 font-semibold text-white" : "text-white/60 hover:bg-white/5"
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "rounded-lg p-0.5",
                                        activeFrame === id ? "ring-2 ring-[#c6f432]" : "ring-1 ring-white/15"
                                      )}
                                    >
                                      <CollageFrameThumb
                                        id={id}
                                        palette={framePaletteFor(template, id)}
                                        fonts={frameFonts}
                                        tagline={template.frameOptions[id]?.tagline}
                                        title={eventName}
                                        subtitle={eventSubtitle}
                                        width={48}
                                      />
                                    </span>
                                    {template.frameOptions[id]?.label ?? FRAME_DESIGNS[id].label}
                                  </button>
                                );
                              }
                              const size = frame.images[sizeId] ? sizeId : firstImageSize(frame);
                              const image = frame.images[size]!;
                              const dims = collageSize(size);
                              const active = activeFrame === frame.key;
                              return (
                                <button
                                  key={frame.key}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => chooseImageFrame(frame.key)}
                                  className={cn(
                                    "flex shrink-0 flex-col items-center gap-1 rounded-xl p-1 text-[11px]",
                                    active ? "bg-white/10 font-semibold text-white" : "text-white/60 hover:bg-white/5"
                                  )}
                                >
                                  <span className={cn("rounded-lg p-0.5", active ? "ring-2 ring-[#c6f432]" : "ring-1 ring-white/15")}>
                                    <ImageFrameThumb
                                      url={image.url}
                                      area={image.area}
                                      aspect={dims.height / dims.width}
                                      background={frame.background}
                                      width={48}
                                    />
                                  </span>
                                  {frame.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4">
                          {(
                            [
                              { id: "clean", label: "Clean" },
                              { id: "polaroid", label: "Polaroid" },
                              ...(eventFrameAvailable ? [{ id: "event", label: "Event frame" }] : []),
                            ] as { id: FrameStyle; label: string }[]
                          ).map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={activeFrame === option.id}
                              onClick={() => {
                                setFrameStyle(option.id);
                                if (option.id === "event") setSpacing(0);
                              }}
                              className={cn(
                                "h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold",
                                activeFrame === option.id ? "bg-white text-neutral-950" : "bg-white/10 text-white/75"
                              )}
                            >
                              {option.label}
                            </button>
                          ))}
                          <span className="mx-1 h-5 w-px shrink-0 bg-white/15" />
                          {!designFrame && !activeImageFrame?.def.text && (
                            <button
                              type="button"
                              aria-pressed={showLabel}
                              onClick={() => setShowLabel((v) => !v)}
                              className={cn(
                                "h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold",
                                showLabel ? "bg-[#c6f432] text-neutral-950" : "bg-white/10 text-white/75"
                              )}
                            >
                              Event name
                            </button>
                          )}
                          <button
                            type="button"
                            aria-pressed={rounded}
                            onClick={() => setRounded((v) => !v)}
                            className={cn(
                              "h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold",
                              rounded ? "bg-[#c6f432] text-neutral-950" : "bg-white/10 text-white/75"
                            )}
                          >
                            Rounded
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-12 shrink-0 text-xs text-white/60">Border</span>
                          <input
                            type="range"
                            aria-label="Border width"
                            min={0}
                            max={60}
                            step={2}
                            value={spacing}
                            onChange={(event) => setSpacing(Number(event.target.value))}
                            className="h-1 min-w-0 flex-1 accent-[#c6f432]"
                          />
                        </div>
                        {!designFrame && !activeImageFrame?.def.background && (
                          <div className="flex items-center gap-2">
                            <span className="w-12 shrink-0 text-xs text-white/60">Color</span>
                            <div className="flex items-center gap-2">
                              {BACKGROUND_SWATCHES.map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  aria-label={`Background ${color}`}
                                  aria-pressed={background === color}
                                  onClick={() => setBackground(color)}
                                  className={cn(
                                    "size-6 rounded-full border border-white/20",
                                    background === color && "ring-2 ring-[#c6f432] ring-offset-2 ring-offset-[#14111f]"
                                  )}
                                  style={{ background: color }}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {tool === "size" && (
                      <div className="flex gap-2.5">
                        {COLLAGE_SIZES.map((option) => {
                          const active = option.id === sizeId && activeFrame !== "event";
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setSizeId(option.id);
                                if (frameStyle === "event") setFrameStyle("clean");
                                // An image frame not made for this size gives way to the theme's first frame.
                                if (imageFrameDef && !imageFrameDef.images[option.id]) {
                                  setFrameStyle(template.frames[0] ?? "clean");
                                }
                              }}
                              className={cn(
                                "flex h-[88px] w-20 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl text-[11px]",
                                active ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5"
                              )}
                            >
                              <span
                                className={cn("block rounded-md border-2", active ? "border-[#c6f432]" : "border-white/35")}
                                style={{
                                  width: 36 * Math.min(1, option.width / option.height),
                                  height: 36 * Math.min(1, option.height / option.width),
                                }}
                              />
                              <span className="font-semibold">{option.label}</span>
                              <span className="text-white/40">{option.hint}</span>
                            </button>
                          );
                        })}
                        {activeFrame === "event" && (
                          <p className="self-center text-xs text-white/50">The event frame sets its own size.</p>
                        )}
                        {activeImageFrame && Object.keys(activeImageFrame.def.images).length < COLLAGE_SIZES.length && (
                          <p className="self-center text-xs text-white/50">
                            {activeImageFrame.def.label} comes in{" "}
                            {COLLAGE_SIZES.filter((option) => activeImageFrame.def.images[option.id])
                              .map((option) => option.label)
                              .join(" and ")}
                            .
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-4 px-2">
                    {TOOLS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={tool === item.id}
                        onClick={() => setTool(item.id)}
                        className={cn(
                          "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
                          tool === item.id ? "text-white" : "text-white/45"
                        )}
                      >
                        <item.icon weight={tool === item.id ? "fill" : "regular"} className="size-6" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* ── Photo picker sheet ── */}
            {pickerTarget !== null && (
              <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/60" onClick={() => setPickerTarget(null)}>
                <div
                  className="flex max-h-[82dvh] flex-col rounded-t-3xl border-t border-white/10 bg-[#14111f] pb-[max(1rem,env(safe-area-inset-bottom))]"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-5 pt-4 pb-3">
                    <div>
                      <p className="text-base font-bold">Add photo {pickerTarget + 1}</p>
                      <p className="text-xs text-white/55">
                        {filledCount} of {layout.cells.length} filled
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close photo picker"
                      className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
                      onClick={() => setPickerTarget(null)}
                    >
                      <XIcon weight="bold" className="size-5" />
                    </button>
                  </div>

                  <div className="mx-5 mb-3 grid grid-cols-2 gap-1 rounded-full bg-white/[0.06] p-1">
                    {(
                      [
                        ...(albumPhotos.length ? [{ id: "album", label: "Event album" }] : []),
                        { id: "camera", label: "Camera" },
                      ] as { id: "album" | "camera"; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={pickerTab === tab.id}
                        onClick={() => setPickerTab(tab.id)}
                        className={cn(
                          "h-9 rounded-full text-xs font-semibold",
                          albumPhotos.length ? "" : "col-span-2",
                          pickerTab === tab.id ? "bg-white text-neutral-950" : "text-white/70"
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {notice && (
                    <p className="mx-5 mb-3 rounded-2xl bg-amber-500/10 px-3.5 py-2 text-xs text-amber-400">{notice}</p>
                  )}

                  <div className="min-h-0 flex-1 overflow-y-auto px-5">
                    {pickerTab === "album" && albumPhotos.length > 0 ? (
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {albumPhotos.map((photo) => {
                          const used = Object.values(photos).some(
                            (p) => p.albumId === photo.id && visibleCells.some((c) => c.photoId === p.id)
                          );
                          return (
                            <button
                              key={photo.id}
                              type="button"
                              disabled={Boolean(loadingAlbumId)}
                              onClick={() => void addAlbumPhoto(photo, pickerTarget)}
                              className="relative aspect-square overflow-hidden rounded-xl bg-white/5 disabled:opacity-60"
                            >
                              <img
                                src={photo.thumbnailUrl ?? photo.previewUrl ?? photo.url}
                                alt=""
                                loading="lazy"
                                className="size-full object-cover"
                              />
                              {used && (
                                <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-[#c6f432] text-neutral-950">
                                  <CheckCircleIcon weight="fill" className="size-4" />
                                </span>
                              )}
                              {loadingAlbumId === photo.id && (
                                <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                                  <CircleNotchIcon className="size-6 animate-spin" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <GuestCameraCapture
                        active={pickerTab === "camera" && pickerTarget !== null}
                        disabled={adding}
                        onCapture={(file) => void addDeviceFiles([file])}
                      />
                    )}
                  </div>

                  <div className="px-5 pt-3">
                    <button
                      type="button"
                      disabled={adding}
                      onClick={() => libraryRef.current?.click()}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 text-sm font-semibold hover:bg-white/15 disabled:opacity-50"
                    >
                      {adding ? (
                        <CircleNotchIcon className="size-5 animate-spin" />
                      ) : (
                        <DeviceMobileIcon weight="bold" className="size-5" />
                      )}
                      {adding ? "Adding…" : "Choose from this device"}
                    </button>
                    <input
                      ref={libraryRef}
                      type="file"
                      multiple
                      accept="image/*,.heic,.heif"
                      className="sr-only"
                      onChange={(event) => {
                        void addDeviceFiles(Array.from(event.target.files ?? []));
                        event.target.value = "";
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          /* ── Share step ── */
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-md flex-col gap-5">
              {result && (
                <div className="flex justify-center pt-2">
                  <img
                    src={result.url}
                    alt="Your collage"
                    className="max-h-[42dvh] w-auto rounded-2xl shadow-2xl shadow-black/60"
                  />
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-white/70">Caption</span>
                <textarea
                  value={caption}
                  onChange={(event) => setCustomCaption(event.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#c6f432] focus:ring-2 focus:ring-[#c6f432]/25"
                />
              </label>

              <div>
                <p className="mb-3 text-xs font-semibold text-white/70">Post to</p>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: "instagram", label: "Instagram" },
                      { id: "whatsapp", label: "WhatsApp" },
                      { id: "threads", label: "Threads" },
                      { id: "x", label: "X" },
                    ] as const
                  ).map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => void shareTo(app.id)}
                      className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-white/75"
                    >
                      <BrandMark brand={app.id} />
                      {app.label}
                    </button>
                  ))}
                </div>
              </div>

              {shareNotice && (
                <p className="rounded-2xl bg-white/[0.06] px-3.5 py-2.5 text-xs text-white/75">{shareNotice}</p>
              )}

              <div className="space-y-2.5">
                {nativeShareAvailable && (
                  <button
                    type="button"
                    onClick={() => void nativeShare()}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#c6f432] text-sm font-bold text-neutral-950 hover:bg-[#d4ff4a]"
                  >
                    <ShareNetworkIcon weight="bold" className="size-5" />
                    More apps
                  </button>
                )}
                <button
                  type="button"
                  onClick={saveImage}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 text-sm font-semibold hover:bg-white/15"
                >
                  <DownloadSimpleIcon weight="bold" className="size-5" />
                  Save image
                </button>
                {uploadsEnabled && (
                  <button
                    type="button"
                    onClick={() => void addToAlbum()}
                    disabled={upload.status === "uploading" || upload.status === "done"}
                    className="relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/10 bg-white/10 text-sm font-semibold hover:bg-white/15 disabled:hover:bg-white/10"
                  >
                    {upload.status === "uploading" && (
                      <span
                        className="absolute inset-y-0 left-0 bg-[#c6f432]/20 transition-[width]"
                        style={{ width: `${upload.progress}%` }}
                      />
                    )}
                    {upload.status === "done" ? (
                      <CheckCircleIcon weight="fill" className="relative size-5 text-green-400" />
                    ) : (
                      <UploadSimpleIcon weight="bold" className="relative size-5" />
                    )}
                    <span className="relative">
                      {upload.status === "uploading"
                        ? `Adding to album… ${upload.progress}%`
                        : upload.status === "done"
                          ? "Added to the event album"
                          : "Add to event album"}
                    </span>
                  </button>
                )}
                {upload.status === "error" && upload.error && (
                  <p className="text-center text-xs text-red-400">{upload.error}</p>
                )}
              </div>

              <p className="text-center text-[11px] leading-relaxed text-white/45">
                {nativeShareAvailable
                  ? "Tap an app, then pick it in your phone's share menu."
                  : "On a computer the image is saved first, then the app opens so you can attach it."}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
