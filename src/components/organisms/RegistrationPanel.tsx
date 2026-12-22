"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toLocalInput } from "@/lib/local-input";
import type { SignupState } from "@/lib/signups";
import { MAX_ENTRIES } from "@/lib/validation";
import { ErrorText } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Input } from "../atoms/Input";
import { CopyField } from "../molecules/CopyField";
import { LocalTime } from "../molecules/LocalTime";
import { QrCode } from "../molecules/QrCode";

const PILL: Record<SignupState, { label: string; tone: string }> = {
  open: { label: "Open", tone: "bg-success-soft text-success" },
  full: { label: "Full", tone: "bg-accent-tint text-accent-tint-ink" },
  closed: { label: "Closed", tone: "bg-surface-sunken text-muted" },
  off: { label: "Closed", tone: "bg-surface-sunken text-muted" },
  started: { label: "Closed", tone: "bg-surface-sunken text-muted" },
};

/** Organizer-only: share the sign-up link, open or close it, and set a spot limit and closing time. */
export function RegistrationPanel({
  tournamentId,
  registrationOpen,
  state,
  count,
  maxEntries,
  closesAt,
  teams,
  isPrivate = false,
}: {
  tournamentId: string;
  /** The organizer's on/off switch. */
  registrationOpen: boolean;
  /** Whether the link takes names right now (also false once full or past the closing time). */
  state: SignupState;
  count: number;
  maxEntries: number | null;
  closesAt: string | null;
  teams: boolean;
  isPrivate?: boolean;
}) {
  const router = useRouter();
  const path = `/tournaments/${tournamentId}/join`;
  const [url, setUrl] = useState(path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [limit, setLimit] = useState("");
  const [closeAt, setCloseAt] = useState("");

  useEffect(() => setUrl(window.location.origin + path), [path]);

  async function patch(body: object) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Could not update sign-ups");
      return false;
    }
    router.refresh();
    return true;
  }

  function startEditing() {
    setLimit(maxEntries ? String(maxEntries) : "");
    setCloseAt(closesAt ? toLocalInput(closesAt) : "");
    setError(null);
    setEditing(true);
  }

  async function saveLimits(e: React.FormEvent) {
    e.preventDefault();
    const ok = await patch({
      maxEntries: limit.trim() ? Number(limit) : null,
      // datetime-local has no zone; new Date() reads it as the browser's local time.
      registrationClosesAt: closeAt ? new Date(closeAt).toISOString() : null,
    });
    if (ok) setEditing(false);
  }

  const who = teams ? "players" : "entries";
  const reopen = registrationOpen && state === "closed";
  const pill = PILL[state];
  const description = isPrivate
    ? "This tournament is private. Make it unlisted or public in Edit to share a sign-up link."
    : !registrationOpen
      ? "Open sign-ups to let players add themselves with a link."
      : state === "full"
        ? "Every spot is taken. Raise the limit to let more people in."
        : state === "closed"
          ? "The closing time has passed. Reopen to take more sign-ups."
          : "Share this link and players can add their own name, no account needed.";
  const now = Date.now();

  return (
    <Card tone={state === "open" ? "outlined" : "default"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink">
            Sign-up link
            <span className={`rounded-full px-2 py-0.5 font-sans text-xs font-medium ${pill.tone}`}>{pill.label}</span>
          </h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        <Button
          variant={registrationOpen && !reopen ? "secondary" : "primary"}
          onClick={() => patch({ registrationOpen: reopen || !registrationOpen })}
          disabled={busy || isPrivate}
        >
          {busy ? "Saving…" : reopen ? "Reopen sign-ups" : registrationOpen ? "Close sign-ups" : "Open sign-ups"}
        </Button>
      </div>

      {registrationOpen && (
        <div className="mt-4">
          <CopyField value={url} label="Sign-up link" />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <button type="button" onClick={() => setShowQr(!showQr)} aria-expanded={showQr} className="rounded font-medium text-accent-ink hover:underline">
              {showQr ? "Hide QR code" : "Show QR code"}
            </button>
            <a href={`/tournaments/${tournamentId}/poster`} target="_blank" rel="noopener" className="rounded font-medium text-muted hover:text-ink">
              Printable poster ↗
            </a>
          </div>
          {showQr && (
            <div className="mt-3 flex flex-wrap items-center gap-4 rounded-2xl bg-surface-sunken p-4">
              <QrCode value={url} title="QR code for the sign-up link" className="h-40 w-40 shrink-0 rounded-lg" />
              <p className="max-w-56 text-sm text-muted">
                Players scan this with their phone camera to open the sign-up page. Show it on a screen at the venue, or print the poster.
              </p>
            </div>
          )}
        </div>
      )}

      {!isPrivate && (
        <div className="mt-4 border-t border-line pt-4">
          {editing ? (
            <form onSubmit={saveLimits} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-ink">Spot limit</span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={MAX_ENTRIES}
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    placeholder="No limit"
                    className="mt-1"
                    aria-describedby="limit-hint"
                  />
                  <span id="limit-hint" className="mt-1 block text-xs text-subtle">
                    Most {who}, counting ones you add.
                  </span>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-ink">Close sign-ups at</span>
                  <Input
                    type="datetime-local"
                    value={closeAt}
                    onChange={(e) => setCloseAt(e.target.value)}
                    min={toLocalInput(new Date(now + 60_000).toISOString())}
                    className="mt-1"
                    aria-describedby="close-hint"
                  />
                  <span id="close-hint" className="mt-1 block text-xs text-subtle">
                    Your local time. Leave empty to keep it open.
                  </span>
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? "Saving…" : "Save limits"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={busy}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <dl className="flex flex-wrap gap-x-5 gap-y-1 text-muted">
                <div className="flex gap-1.5">
                  <dt>Spots</dt>
                  <dd className="font-medium tabular-nums text-ink">{maxEntries ? `${count} of ${maxEntries} taken` : `${count}, no limit`}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>{state === "closed" ? "Closed" : "Closes"}</dt>
                  <dd className="font-medium text-ink">{closesAt ? <LocalTime iso={closesAt} /> : "When you close it"}</dd>
                </div>
              </dl>
              <Button variant="ghost" size="sm" onClick={startEditing}>
                {maxEntries || closesAt ? "Change limits" : "Set limits"}
              </Button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </Card>
  );
}
