export function eventPageUrl(baseWebUrl: string, slug: string) {
  return `${baseWebUrl.replace(/\/$/, "")}/e/${slug}`;
}

export function mediaPageUrl(baseWebUrl: string, slug: string, mediaId: string) {
  const url = new URL(eventPageUrl(baseWebUrl, slug));
  url.searchParams.set("photo", mediaId);
  return url.toString();
}

export function eventAnnouncement(eventName: string, eventUrl: string) {
  return `You're invited to ${eventName}!\n\nJoin us and explore the event gallery. You can upload your photos, view other moments, and participate in the event activities.\n\nVisit: ${eventUrl}`;
}

export function winnerAnnouncement(eventName: string, winnerName: string, eventUrl: string) {
  return `${winnerName} is the announced winner of ${eventName}.\n\nSee the event gallery:\n${eventUrl}`;
}

export function whatsAppShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function mailtoShareUrl(subject: string, body: string) {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function gmailShareUrl(subject: string, body: string) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function xShareUrl(text: string) {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}

export const INSTAGRAM_WEB_URL = "https://www.instagram.com/";

export function canUseNativeShare(nav: { share?: unknown } | null | undefined) {
  return typeof nav?.share === "function";
}

export function sharePlan(nativeSupported: boolean) {
  return {
    native: nativeSupported,
    fallback: ["copy"] as const,
  };
}

export const INSTAGRAM_SHARE_NOTE =
  "Instagram does not accept a photo shared directly from the browser. Download the image, then upload it in the Instagram app.";
