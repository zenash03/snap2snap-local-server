export type WallStill = {
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  type: string;
  mimeType: string;
};

export function wallStillUrl(item: WallStill) {
  if (item.thumbnailUrl && item.thumbnailUrl !== item.url) return item.thumbnailUrl;
  if (item.previewUrl && item.previewUrl !== item.url) return item.previewUrl;
  if (item.type === "photo" || item.mimeType.startsWith("image/")) return item.url;
  return item.thumbnailUrl || "";
}

export function preloadStill(url: string, timeoutMs = 800) {
  if (!url || typeof window === "undefined") return Promise.resolve();
  return new Promise<void>((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      const decode = img.decode?.();
      if (decode) void decode.then(finish, finish);
      else finish();
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish();
    };
    img.src = url;
  });
}
