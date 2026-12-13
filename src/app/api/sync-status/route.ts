import { getDirectoryStatus, getSyncIntervalSeconds } from "@/lib/members";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getDirectoryStatus();
  const syncInterval = getSyncIntervalSeconds();

  const cacheControl =
    syncInterval < 15
      ? "no-store"
      : `public, max-age=0, s-maxage=${Math.min(syncInterval, 60)}, stale-while-revalidate=${syncInterval}`;

  return Response.json(
    {
      version: status.version,
      count: status.count,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
