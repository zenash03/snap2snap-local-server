export function formatCents(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function formatGib(bytes: number) {
  const gib = bytes / 1024 ** 3;
  if (gib === 0) return "0 GiB";
  const digits = gib >= 10 ? 1 : gib >= 0.01 ? 2 : 4;
  return `${gib.toFixed(digits)} GiB`;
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
