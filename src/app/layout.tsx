import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/brand";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND_CONFIG.identityBaseUrl),
  title: {
    default: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    template: `%s`,
  },
  description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
  openGraph: {
    type: "website",
    siteName: BRAND_CONFIG.platformName,
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
    url: BRAND_CONFIG.identityBaseUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description: `${BRAND_CONFIG.clubDescription} ${BRAND_CONFIG.clubMotto}`,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
