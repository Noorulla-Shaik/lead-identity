import type { MetadataRoute } from "next";
import { BRAND_CONFIG } from "@/config/brand";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${BRAND_CONFIG.identityBaseUrl}/sitemap.xml`,
  };
}
