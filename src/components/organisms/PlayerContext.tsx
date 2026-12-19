"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { playerLink, savePlayer, savedPlayers, setSavedPlayers } from "@/lib/player-store";
import { Card } from "../atoms/Card";
import { CopyField } from "../molecules/CopyField";

export type Me = { name: string; key: string; participantId: string | null };

const PlayersCtx = createContext<Me[]>([]);

/** The players this browser can act for in the current tournament (from saved player keys). */
export const useMe = () => useContext(PlayersCtx);

/**
 * Recognizes players who signed up from this browser (or opened their personal link, which
 * carries ?key=), so their own matches offer "Report result". Shows who they're playing as and
 * their personal link for other devices.
 */
export function PlayerProvider({
  tournamentId,
  started,
  enabled,
  children,
}: {
  tournamentId: string;
  started: boolean;
  enabled: boolean;
  children: ReactNode;
}) {
  const [players, setPlayers] = useState<Me[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const url = new URL(window.location.href);
    const fromLink = url.searchParams.get("key");
    if (fromLink) {
      savePlayer(tournamentId, { name: "", key: fromLink });
      url.searchParams.delete("key");
      // Keep the key out of the address bar, history and anything the visitor shares next.
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    const saved = savedPlayers(tournamentId);
    if (saved.length === 0) return;
    let cancelled = false;
    fetch(`/api/tournaments/${tournamentId}/me`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: saved.map((p) => p.key) }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { players: Me[] } | null) => {
        if (cancelled || !data) return;
        setPlayers(data.players);
        // Forget keys that no longer match anyone (e.g. the organizer removed that player).
        setSavedPlayers(tournamentId, data.players.map(({ name, key }) => ({ name, key })));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tournamentId, enabled]);

  function forget(key: string) {
    setSavedPlayers(tournamentId, savedPlayers(tournamentId).filter((p) => p.key !== key));
    setPlayers((list) => list.filter((p) => p.key !== key));
  }

  return (
    <PlayersCtx.Provider value={players}>
      {players.length > 0 && (
        <Card tone="outlined" className="space-y-4">
          {players.map((p) => (
            <div key={p.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink">You&apos;re playing as {p.name}</h2>
                <button type="button" onClick={() => forget(p.key)} className="rounded text-xs font-medium text-muted hover:text-ink">
                  Not you? Forget on this device
                </button>
              </div>
              <p className="mb-2 mt-1 text-sm text-muted">
                {started
                  ? "When your match is ready, use “Report result” on it. The organizer confirms every result."
                  : "Once the tournament starts, you can report your own match results here."}{" "}
                Open your personal link to do it from another device.
              </p>
              {/* Only rendered after the effect has run, so window is available. */}
              <CopyField value={playerLink(tournamentId, p.key)} label={`Personal link for ${p.name}`} />
            </div>
          ))}
        </Card>
      )}
      {children}
    </PlayersCtx.Provider>
  );
}
