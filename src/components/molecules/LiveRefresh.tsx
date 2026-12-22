"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const EVERY_MS = 10_000;

/**
 * Keeps a tournament page current without reloading: every 10 seconds (only while the tab is
 * visible) it asks whether anything changed, and refreshes the page data if so. Form inputs and
 * other on-screen state are kept, since React only updates what changed.
 */
export function LiveRefresh({ tournamentId, version, every = EVERY_MS }: { tournamentId: string; version: string; /** Milliseconds between checks. */ every?: number }) {
  const router = useRouter();
  const known = useRef(version);

  useEffect(() => {
    known.current = version; // a refresh brought a newer page
  }, [version]);

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/tournaments/${tournamentId}/version`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const { version: latest } = (await res.json()) as { version: string };
        if (latest !== known.current) {
          known.current = latest;
          router.refresh();
        }
      } catch {
        // Offline for a moment: try again next time.
      }
    }
    const timer = setInterval(check, every);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tournamentId, router, every]);

  return null;
}
