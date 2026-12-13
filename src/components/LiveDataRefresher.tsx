"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

interface LiveDataRefresherProps {
  intervalSeconds: number;
  initialVersion?: string;
}

/**
 * Automatically refreshes open pages via `router.refresh()` when Google Sheets
 * data changes, polling only while the browser tab is active and visible.
 */
export function LiveDataRefresher({
  intervalSeconds,
  initialVersion,
}: LiveDataRefresherProps) {
  const router = useRouter();
  const versionRef = useRef<string | null>(initialVersion ?? null);
  const lastCheckAtRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  useEffect(() => {
    lastCheckAtRef.current = Date.now();
    const intervalMs = Math.max(2000, intervalSeconds * 1000);

    const checkForUpdates = async () => {
      if (document.visibilityState !== "visible" || inFlightRef.current) {
        return;
      }

      inFlightRef.current = true;
      lastCheckAtRef.current = Date.now();

      try {
        const res = await fetch("/api/sync-status", {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;

        const data = (await res.json()) as { version?: string };
        if (!data?.version || data.version === "error") return;

        if (versionRef.current === null) {
          versionRef.current = data.version;
          return;
        }

        if (versionRef.current !== data.version) {
          versionRef.current = data.version;
          router.refresh();
        }
      } catch {
        // Silently ignore transient network hiccups in open tabs
      } finally {
        inFlightRef.current = false;
      }
    };

    const timer = window.setInterval(() => {
      void checkForUpdates();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastCheckAtRef.current >= intervalMs
      ) {
        void checkForUpdates();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalSeconds, router]);

  return null;
}
