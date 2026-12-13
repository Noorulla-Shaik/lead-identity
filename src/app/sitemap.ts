import type { MetadataRoute } from "next";
import { BRAND_CONFIG, getCanonicalProfileUrl } from "@/config/brand";
import { getAllMembers } from "@/lib/members";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const members = await getAllMembers();
  const now = new Date();

  return [
    {
      url: BRAND_CONFIG.identityBaseUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...members.map((member) => ({
      url: getCanonicalProfileUrl(member.slug),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
  ];
}
