"use client";

import { useEffect } from "react";

/** Last-resort error screen (when even the layout fails). Reports the crash like app/error.tsx. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    fetch("/api/report-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: (error.message || "Unknown error").slice(0, 500), digest: error.digest, path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "6rem 1rem", background: "#111014", color: "#f4f4f5" }}>
        <h1 style={{ fontSize: "2rem", margin: 0 }}>Something went wrong</h1>
        <p style={{ color: "#a1a1aa" }}>Laurel hit a snag. Your tournament data is safe.</p>
        <button onClick={reset} style={{ marginTop: "1.5rem", padding: "0.6rem 1.4rem", borderRadius: 999, border: 0, background: "#f4f4f5", color: "#111014", fontWeight: 600 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
