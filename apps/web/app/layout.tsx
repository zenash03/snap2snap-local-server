import type { Metadata } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { ThemeProvider } from "@/components/theme-provider";
import { SupportWidget } from "@/components/support-widget";

const siteUrl = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_BASE_WEB_URL ?? "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
})();

export const metadata: Metadata = {
  // Makes share-image and canonical URLs absolute.
  metadataBase: siteUrl,
  title: "Snap2Snap",
  description: "Collect photos & videos from every guest — one link, one album, zero hassle.",
  openGraph: {
    siteName: "Snap2Snap",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={fontVariables}
    >
      <body className="min-h-full bg-background font-sans text-foreground antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}")||"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`,
          }}
        />
        <ThemeProvider>
          <GoogleOAuthProvider
            clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!}
          >
            {children}
            <SupportWidget />
          </GoogleOAuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}