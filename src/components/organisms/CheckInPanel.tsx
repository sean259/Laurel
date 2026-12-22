"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorText } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";

/**
 * Organizer-only, before the start: open check-in so entries confirm they're here (from their
 * personal link), tick people off by hand, and remove everyone who didn't show up.
 */
export function CheckInPanel({
  tournamentId,
  open,
  entries,
  unit,
}: {
  tournamentId: string;
  open: boolean;
  /** Who checks in: players, or teams for solo/squad entries. */
  entries: { name: string; checkedIn: boolean }[];
  unit: "player" | "team";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const here = entries.filter((e) => e.checkedIn).length;
  const missing = entries.length - here;
  const plural = (n: number) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  async function call(tag: string, url: string, init: RequestInit) {
    setBusy(tag);
    setError(null);
    try {
      const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
      if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Something went wrong. Try again.");
      setConfirming(false);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  const setOpen = (value: boolean) =>
    call("toggle", `/api/tournaments/${tournamentId}`, { method: "PATCH", body: JSON.stringify({ checkInOpen: value }) });
  const mark = (name: string, checkedIn: boolean) =>
    call(name, `/api/tournaments/${tournamentId}/check-in`, { method: "POST", body: JSON.stringify({ name, checkedIn }) });
  const removeNoShows = () => call("remove", `/api/tournaments/${tournamentId}/no-shows`, { method: "POST" });

  return (
    <Card tone="outlined" className="space-y-4 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
            Check-in
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${open ? "bg-success-soft text-success" : "bg-surface-sunken text-muted"}`}
            >
              {open ? "Open" : "Closed"}
            </span>
          </h2>
          <p className="mt-1 max-w-prose text-sm text-muted">
            {open
              ? `${unit === "team" ? "Captains" : "Players"} tap “I’m here” from their personal link. Tick off anyone who tells you in person.`
              : "Before you start, open check-in so everyone confirms they’re here. Then remove the no-shows in one click."}
          </p>
        </div>
        <Button size="sm" variant={open ? "secondary" : "accent"} disabled={busy !== null} onClick={() => setOpen(!open)}>
          {busy === "toggle" ? "Saving…" : open ? "Close check-in" : "Open check-in"}
        </Button>
      </div>

      {(open || here > 0) && entries.length > 0 && (
        <>
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-ink">
                <span className="tabular-nums">{here}</span> of <span className="tabular-nums">{entries.length}</span> checked in
              </span>
              {missing > 0 && <span className="text-xs text-muted">{plural(missing)} not yet</span>}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${(here / entries.length) * 100}%` }} />
            </div>
          </div>

          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((e) => (
              <li key={e.name}>
                <label
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                    e.checkedIn ? "border-success-line bg-success-soft text-ink" : "border-line bg-surface text-muted hover:border-line-hover"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={e.checkedIn}
                    disabled={busy !== null}
                    onChange={() => mark(e.name, !e.checkedIn)}
                    className="h-4 w-4 shrink-0 accent-[var(--c-success)]"
                  />
                  <span className="truncate">{e.name}</span>
                  {busy === e.name && <span className="ml-auto text-xs text-subtle">…</span>}
                </label>
              </li>
            ))}
          </ul>

          {missing > 0 &&
            (confirming ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm">
                <span className="text-ink">
                  Remove {plural(missing)} who haven’t checked in? {unit === "player" ? "Teams will need mixing again." : "This can’t be undone."}
                </span>
                <span className="ml-auto flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" variant="danger" disabled={busy !== null} onClick={removeNoShows}>
                    {busy === "remove" ? "Removing…" : "Remove"}
                  </Button>
                </span>
              </div>
            ) : (
              <Button size="sm" variant="secondary" disabled={busy !== null || here === 0} onClick={() => setConfirming(true)}>
                Remove {plural(missing)} who didn’t check in
              </Button>
            ))}
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
