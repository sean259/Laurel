"use client";

import { useEffect } from "react";
import { Button } from "@/components/atoms/Button";
import { LaurelMark } from "@/components/atoms/LaurelMark";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Let the organizer of the site know (see lib/alerts.ts). Best effort; nothing is shown if it fails.
  useEffect(() => {
    fetch("/api/report-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: (error.message || "Unknown error").slice(0, 500), digest: error.digest, path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <div role="alert" className="py-24 text-center">
      <LaurelMark className="mx-auto h-12 w-12 text-subtle" />
      <h1 className="mt-6 font-display text-4xl font-semibold text-ink">Something went wrong</h1>
      <p className="mt-3 text-muted">This page hit a snag. Your tournament data is safe.</p>
      <Button onClick={reset} className="mt-8">
        Try again
      </Button>
    </div>
  );
}
