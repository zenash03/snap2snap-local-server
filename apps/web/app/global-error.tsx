"use client";

import { useEffect } from "react";

/*
 * Shown only when the root layout itself fails, so it cannot rely on the
 * app's stylesheet or fonts: everything here is inline.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0913",
          color: "#fff",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Something went wrong · Snap2Snap</title>
        <div>
          <p style={{ fontSize: 64, fontWeight: 800, margin: 0, color: "#C2F22C" }}>Oops</p>
          <h1 style={{ fontSize: 28, margin: "12px 0 8px" }}>Something went wrong.</h1>
          <p style={{ color: "rgba(255,255,255,0.65)", maxWidth: 420, margin: "0 auto 28px", lineHeight: 1.6 }}>
            This one is on us, not you. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => unstable_retry()}
            style={{
              background: "#C2F22C",
              color: "#0b0913",
              border: 0,
              borderRadius: 999,
              padding: "14px 28px",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
