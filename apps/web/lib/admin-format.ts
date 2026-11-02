export function formatCents(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function trimAmount(value: string) {
  return value.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export function formatStorageSize(bytes: number) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "0 MB";

  const mb = value / (1024 * 1024);
  if (mb > 1024) {
    const gb = mb / 1024;
    const digits = gb >= 10 ? 1 : 2;
    return `${trimAmount(gb.toFixed(digits))} GB`;
  }

  const digits = mb >= 100 ? 0 : mb >= 10 ? 1 : mb >= 0.01 ? 2 : 3;
  return `${trimAmount(mb.toFixed(digits))} MB`;
}

export function formatWhen(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatBucket(bucket: string) {
  if (bucket.length === 7) {
    const [year, month] = bucket.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  const [year, month, day] = bucket.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatAdminStatsRange(from: string, to: string) {
  return `${formatIsoDate(from)} – ${formatIsoDate(to)}`;
}

export function utcDateInputValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function organizerLabel(name: string | null | undefined, email: string) {
  const trimmed = name?.trim();
  return trimmed || email;
}
