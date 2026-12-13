import type { NextRequest } from "next/server";
import { RESERVED_ROUTE_SLUGS, SLUG_REGEX } from "@/lib/sheets-core.mjs";
import { getMemberWithPortraitSource } from "@/lib/members";
import {
  getImageRefreshIntervalSeconds,
  resolveMemberPortrait,
} from "@/lib/portraits";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  if (!SLUG_REGEX.test(slug) || RESERVED_ROUTE_SLUGS.has(slug)) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const resolved = await getMemberWithPortraitSource(slug);
  if (!resolved || !resolved.portraitSource) {
    return new Response("Portrait Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const refreshSeconds = getImageRefreshIntervalSeconds();
  const result = await resolveMemberPortrait({
    slug,
    sourceUrl: resolved.portraitSource.sourceUrl,
    sourceHash: resolved.portraitSource.sourceHash,
    refreshIntervalSeconds: refreshSeconds,
  });

  if (!result) {
    return new Response("Portrait Unavailable", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
    });
  }

  const maxAge = Math.min(refreshSeconds, 300);

  return new Response(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      ETag: result.etag,
      "Cache-Control": `public, max-age=${maxAge}, s-maxage=${refreshSeconds}, stale-while-revalidate=86400`,
    },
  });
}
