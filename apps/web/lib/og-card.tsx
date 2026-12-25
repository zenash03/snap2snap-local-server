import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/* Share-preview images (WhatsApp, iMessage, X, …) in the brand style. */

export const OG_SIZE = { width: 1200, height: 630 };

const ASSETS = join(process.cwd(), "assets/og");

async function loadAssets() {
  const [heading, body, logo] = await Promise.all([
    readFile(join(ASSETS, "fredoka-latin-700-normal.woff")),
    readFile(join(ASSETS, "nunito-sans-latin-600-normal.woff")),
    readFile(join(ASSETS, "logo-160.png")),
  ]);
  return { heading, body, logo: `data:image/png;base64,${logo.toString("base64")}` };
}

const PURPLE = "#642AEE";
const LIME = "#C2F22C";
const INK = "#0b0913";

export async function renderOgCard({
  eyebrow,
  title,
  subtitle,
  photo,
  badge,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Absolute URL of a photo shown on the right (event cover). */
  photo?: string | null;
  badge: string;
}) {
  const { heading, body, logo } = await loadAssets();
  const titleSize = title.length > 42 ? 58 : title.length > 26 ? 70 : 84;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: INK,
          color: "white",
          fontFamily: "Nunito Sans",
          overflow: "hidden",
        }}
      >
        {/* glows */}
        <div
          style={{
            position: "absolute",
            left: -180,
            top: -220,
            width: 720,
            height: 720,
            borderRadius: 9999,
            background: `radial-gradient(circle, ${PURPLE}aa 0%, ${PURPLE}00 70%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: -200,
            bottom: -260,
            width: 680,
            height: 680,
            borderRadius: 9999,
            background: `radial-gradient(circle, ${LIME}40 0%, ${LIME}00 70%)`,
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px 0 64px 72px",
            width: photo ? 700 : 1060,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={64} height={64} style={{ borderRadius: 16 }} alt="" />
            <div style={{ fontFamily: "Fredoka", fontSize: 36, letterSpacing: -1 }}>Snap2Snap</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontSize: 26,
                color: LIME,
                textTransform: "uppercase",
                letterSpacing: 4,
                marginBottom: 18,
              }}
            >
              {eyebrow}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "Fredoka",
                fontSize: titleSize,
                lineHeight: 1.02,
                letterSpacing: -2,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 22,
                fontSize: 30,
                lineHeight: 1.35,
                color: "rgba(255,255,255,0.72)",
              }}
            >
              {subtitle}
            </div>
          </div>

          <div style={{ display: "flex" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: LIME,
                color: INK,
                borderRadius: 9999,
                padding: "14px 30px",
                fontSize: 28,
                fontFamily: "Fredoka",
              }}
            >
              {badge}
            </div>
          </div>
        </div>

        {photo ? (
          <div
            style={{
              position: "absolute",
              right: 70,
              top: 75,
              display: "flex",
              flexDirection: "column",
              background: "#fffdf7",
              padding: "18px 18px 64px",
              borderRadius: 18,
              transform: "rotate(4deg)",
              boxShadow: "0 40px 80px rgba(0,0,0,0.55)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              width={360}
              height={400}
              style={{ objectFit: "cover", borderRadius: 8 }}
              alt=""
            />
          </div>
        ) : null}
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Fredoka", data: heading, weight: 700, style: "normal" },
        { name: "Nunito Sans", data: body, weight: 600, style: "normal" },
      ],
    }
  );
}
