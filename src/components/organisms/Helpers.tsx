"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_HELPERS } from "@/lib/validation";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Input } from "../atoms/Input";
import { SectionHeading } from "../molecules/SectionHeading";

/**
 * Owner: add co-organizers by email. Whoever signs in with that email can run the event (scores,
 * check-in, sign-ups, announcements), but not change settings, delete it or manage helpers.
 */
export function Helpers({ tournamentId, emails }: { tournamentId: string; emails: string[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(method: "POST" | "DELETE", value: string) {
    setBusy(method === "POST" ? "add" : value);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/helpers`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: value }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      setError((res && (await res.json().catch(() => ({}))).error) || "Couldn't save. Check your connection and try again.");
      return;
    }
    if (method === "POST") setEmail("");
    router.refresh();
  }

  return (
    <section>
      <SectionHeading
        title="Co-organizers"
        count={emails.length || undefined}
        description="People who help you run this tournament: entering scores, checking people in, opening sign-ups and posting announcements. Only you can change its settings or delete it."
      />
      <Card padding="lg" radius="2xl" className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            call("POST", email);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="helper@example.com"
            aria-label="Co-organizer's email"
            autoComplete="off"
            disabled={emails.length >= MAX_HELPERS}
          />
          <Button type="submit" variant="primary" disabled={busy !== null || !email.trim() || emails.length >= MAX_HELPERS} className="shrink-0">
            {busy === "add" ? "Adding…" : "Add co-organizer"}
          </Button>
        </form>
        {error && <Alert>{error}</Alert>}
        <p className="text-xs text-muted">
          They sign in to Laurel with that email, and the tournament shows up on their dashboard under &ldquo;Helping with&rdquo;. Send them the tournament link to let them know.
        </p>
        {emails.length > 0 && (
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {emails.map((e) => (
              <li key={e} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 truncate text-sm font-medium text-ink">{e}</span>
                <button type="button" onClick={() => call("DELETE", e)} disabled={busy !== null} className="shrink-0 rounded text-xs font-medium text-muted hover:text-danger">
                  {busy === e ? "Removing…" : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
