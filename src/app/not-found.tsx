import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/brand";
import { NotFoundView } from "@/components/NotFoundView";

export const metadata: Metadata = {
  title: `Profile Not Found | ${BRAND_CONFIG.platformName}`,
  description: `The requested ${BRAND_CONFIG.clubName} digital identity profile was not found.`,
};

export default function NotFound() {
  return <NotFoundView />;
}
