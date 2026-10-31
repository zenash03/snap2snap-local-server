/**
 * Makes a picked/captured file safe to upload:
 *  - HEIC/HEIF (iPhone photos) are converted to JPEG in the browser, so the API,
 *    storage and every browser's <img> can handle them — no backend change needed.
 *  - Files with an empty MIME type get one from their extension (otherwise they
 *    would be sent as application/octet-stream and usually rejected).
 *
 * Requires:  npm i heic-to
 */

const HEIC_MIME = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);
const HEIC_EXT = /\.(heic|heif)$/i;
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
};

function extOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  let out = "";
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

async function isHeic(file: File) {
  if (HEIC_MIME.has(file.type.toLowerCase()) || HEIC_EXT.test(file.name)) return true;
  if (file.type.startsWith("video/")) return false;

  // Some browsers/OS combos give HEIC an empty type and a odd name — check the file header.
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (head.length < 12) return false;
    return ascii(head, 4, 8) === "ftyp" && HEIC_BRANDS.has(ascii(head, 8, 12));
  } catch {
    return false;
  }
}

/** True for photos/videos (including HEIC files whose MIME type is empty). */
export function looksLikeMedia(file: File) {
  return (
    file.type.startsWith("image/") ||
    file.type.startsWith("video/") ||
    HEIC_EXT.test(file.name) ||
    extOf(file.name) in EXT_MIME
  );
}

async function convertHeic(file: File): Promise<File> {
  try {
    const { heicTo } = await import("heic-to");
    const blob = await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 });
    const base = file.name.replace(HEIC_EXT, "") || "photo";
    return new File([blob], `${base}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch (err) {
    console.error("HEIC conversion failed", err);
    throw new Error("Couldn't convert this HEIC photo. Try exporting it as JPEG first.");
  }
}

export async function prepareUploadFile(file: File): Promise<File> {
  if (await isHeic(file)) return convertHeic(file);

  if (!file.type) {
    const guessed = EXT_MIME[extOf(file.name)];
    if (guessed) {
      return new File([file], file.name, { type: guessed, lastModified: file.lastModified });
    }
  }

  return file;
}