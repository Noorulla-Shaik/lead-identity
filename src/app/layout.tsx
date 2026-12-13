import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/brand";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LiveDataRefresher } from "@/components/LiveDataRefresher";
import { getSyncIntervalSeconds } from "@/lib/members";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND_CONFIG.identityBaseUrl),
  title: {
    default: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    template: `%s`,
  },
  description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    siteName: BRAND_CONFIG.platformName,
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
    url: BRAND_CONFIG.identityBaseUrl,
    images: [
      {
        url: BRAND_CONFIG.ogImagePath,
        width: 1200,
        height: 630,
        alt: `${BRAND_CONFIG.clubName} — ${BRAND_CONFIG.clubMotto}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
    images: [BRAND_CONFIG.ogImagePath],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const syncIntervalSeconds = getSyncIntervalSeconds();

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Syne:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F2EFE7] text-[#151515] antialiased">
        <ThemeProvider>
          <LiveDataRefresher intervalSeconds={syncIntervalSeconds} />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
