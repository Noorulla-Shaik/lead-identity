import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/brand";
import { NotFoundView } from "@/components/NotFoundView";

export const metadata: Metadata = {
  title: `404 — Profile Not Found | ${BRAND_CONFIG.platformName}`,
  description: `The requested ${BRAND_CONFIG.clubName} digital identity profile was not found.`,
};

export default function Custom404Page() {
  return <NotFoundView />;
}
