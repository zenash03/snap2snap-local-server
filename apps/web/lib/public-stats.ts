export type PublicStats = {
  totalMedia: number;
  totalEvents: number;
  totalHosts: number;
};

const FALLBACK_STATS: PublicStats = {
  totalMedia: 0,
  totalEvents: 0,
  totalHosts: 0,
};

/** Absolute API base for Server Components (rewrites like `/backend` only work in the browser). */
function serverApiBase() {
  const publicUrl = process.env.NEXT_PUBLIC_API_URL;
  if (publicUrl && /^https?:\/\//i.test(publicUrl)) {
    return publicUrl.replace(/\/$/, "");
  }
  return (process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000").replace(
    /\/$/,
    ""
  );
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const res = await fetch(`${serverApiBase()}/public/stats`, {
      next: { revalidate: 300, tags: ["public-stats"] },
    });
    if (!res.ok) return FALLBACK_STATS;

    const data = (await res.json()) as Partial<PublicStats>;
    return {
      totalMedia: Number(data.totalMedia ?? 0),
      totalEvents: Number(data.totalEvents ?? 0),
      totalHosts: Number(data.totalHosts ?? 0),
    };
  } catch {
    return FALLBACK_STATS;
  }
}
