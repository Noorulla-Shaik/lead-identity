/**
 * Centralized LEAD Club Brand & Platform Configuration.
 *
 * Uses `NEXT_PUBLIC_SITE_URL` if configured, or defaults to the local development
 * origin (`http://localhost:3000`) until a production domain is confirmed.
 */

function resolveIdentityBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  const vercelPreview = process.env.VERCEL_URL?.trim();
  if (vercelPreview) return `https://${vercelPreview.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  return process.env.NODE_ENV === "production"
    ? "https://leadclub-kitsakshar.vercel.app"
    : "http://localhost:3000";
}

export const BRAND_CONFIG = {
  platformName: "LEAD Identity",
  clubName: "LEAD Club",
  clubMotto: "Learn. Explore. Adapt. Develop.",
  clubDescription:
    "Official individual digital identity registry for LEAD Club.",
  officialWebsiteUrl: "https://leadclub.xyz",
  identityBaseUrl: resolveIdentityBaseUrl(),
  copyrightYear: 2026,
  logoPath: "/images/lead-logo.webp",
  emblemPath: "/images/lead-emblem.webp",
  ogImagePath: "/images/og-home.png",
  colors: {
    warmIvory: "#F2EFE7",
    softCream: "#E8E4DA",
    carbonBlack: "#151515",
    burntOrange: "#C83B12",
    deepOrange: "#A82B0A",
    concreteGrey: "#A5A29A",
    metallicSilver: "#C4C4C4",
  },
} as const;

export function getCanonicalProfileUrl(slug: string): string {
  const cleanSlug = slug.replace(/^\/+|\/+$/g, "");
  return cleanSlug
    ? `${BRAND_CONFIG.identityBaseUrl}/${cleanSlug}`
    : BRAND_CONFIG.identityBaseUrl;
}
