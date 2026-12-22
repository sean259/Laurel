"use client";

import { useState } from "react";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { ErrorText } from "../atoms/Alert";
import { CopyField } from "../molecules/CopyField";

/**
 * Organizer: make a personal link for any player, so players you added yourself (or who lost
 * their link) can report results too. A new link replaces that player's earlier one.
 */
export function PlayerLinks({ tournamentId, players }: { tournamentId: string; players: { name: string; hasLink: boolean }[] }) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const [linked, setLinked] = useState(() => new Set(players.filter((p) => p.hasLink).map((p) => p.name)));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (players.length === 0) return null;

  async function create(name: string) {
    setBusy(name);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/player-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBusy(null);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not create the link");
      return;
    }
    setLinks((l) => ({ ...l, [name]: `${window.location.origin}/tournaments/${tournamentId}?key=${encodeURIComponent(data.key)}` }));
    setLinked((s) => new Set(s).add(name));
  }

  const withLink = players.filter((p) => linked.has(p.name)).length;
  return (
    <Card padding="none">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-6 py-4">
          <span>
            <span className="font-display text-lg font-semibold text-ink">Player links</span>
            <span className="ml-2 text-sm text-muted">
              {withLink} of {players.length} players can report results
            </span>
          </span>
          <span className="text-xs font-medium text-muted group-open:hidden">Show ▸</span>
          <span className="hidden text-xs font-medium text-muted group-open:inline">Hide ▾</span>
        </summary>
        <div className="border-t border-line px-6 py-4">
          <p className="mb-3 text-sm text-muted">
            Players who sign up with the link get their own automatically. Make one here for anyone you added yourself, then send it to
            them privately. Making a new link stops the old one from working.
          </p>
          {error && <ErrorText>{error}</ErrorText>}
          <ul className="divide-y divide-line">
            {players.map((p) => (
              <li key={p.name} className="py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-medium text-ink">
                    {p.name}
                    <span className="ml-2 text-xs font-normal text-subtle">{linked.has(p.name) ? "Has a link" : "No link yet"}</span>
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => create(p.name)} disabled={busy !== null}>
                    {busy === p.name ? "Making…" : linked.has(p.name) ? "New link" : "Make link"}
                  </Button>
                </div>
                {links[p.name] && (
                  <div className="mt-2">
                    <CopyField value={links[p.name]} label={`Personal link for ${p.name}`} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </Card>
  );
}
