"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { groupName } from "@/lib/groups";
import { playerLink, savePlayer, savedPlayers, setSavedPlayers, teamLink } from "@/lib/player-store";
import { useRouter } from "next/navigation";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { LocalTime } from "../molecules/LocalTime";
import { CopyField } from "../molecules/CopyField";

export type Me = {
  name: string;
  key: string;
  participantId: string | null;
  checkedIn: boolean;
  /** Squads before the start: the team's invite code (team members), or a free agent on no team. */
  invite?: string;
  freeAgent?: boolean;
  /** Before the start: their place on the waitlist (1 = next in). */
  waitlisted?: number;
};

/** What "My matches" needs of each match (kept small: it's sent to the browser). */
export type SlimMatch = {
  id: string;
  bracket: string;
  round: number;
  group: number | null;
  p1: string | null;
  p2: string | null;
  s1: number | null;
  s2: number | null;
  winnerId: string | null;
  status: string;
  bye: boolean;
  /** Scheduled time (ISO) and place, if the organizer set them. */
  at: string | null;
  place: string | null;
};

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
  checkInOpen = false,
  enabled,
  matches,
  names,
  children,
}: {
  tournamentId: string;
  started: boolean;
  /** Check-in is open: show "I'm here" to recognized players before the start. */
  checkInOpen?: boolean;
  enabled: boolean;
  matches: SlimMatch[];
  names: Record<string, string>;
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

  const router = useRouter();
  const [checking, setChecking] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  async function checkIn(p: Me, checkedIn: boolean) {
    setChecking(p.key);
    setCheckError(null);
    try {
      const res = await fetch(`/api/tournaments/${tournamentId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: p.key, checkedIn }),
      });
      if (!res.ok) return setCheckError((await res.json().catch(() => ({}))).error ?? "Couldn't check in. Try again.");
      setPlayers((list) => list.map((x) => (x.key === p.key ? { ...x, checkedIn } : x)));
      router.refresh();
    } catch {
      setCheckError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setChecking(null);
    }
  }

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
                <h2 className="font-display text-lg font-semibold text-ink">
                  {p.waitlisted ? <>{p.name}: #{p.waitlisted} on the waitlist</> : <>You&apos;re playing as {p.name}</>}
                </h2>
                <button type="button" onClick={() => forget(p.key)} className="rounded text-xs font-medium text-muted hover:text-ink">
                  Not you? Forget on this device
                </button>
              </div>
              {!started && p.invite && (
                <div className="mt-3 rounded-2xl bg-surface-sunken px-4 py-3">
                  <p className="text-sm font-medium text-ink">Team invite link</p>
                  <p className="mb-2 mt-0.5 text-xs text-muted">Teammates open this to add their own name to your team.</p>
                  <CopyField value={teamLink(tournamentId, p.invite)} label="Team invite link" />
                </div>
              )}
              {!started && checkInOpen && !p.freeAgent && !p.waitlisted && (
                <div
                  className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                    p.checkedIn ? "bg-success-soft" : "bg-accent-soft ring-1 ring-accent/30"
                  }`}
                >
                  <div>
                    <p className="font-medium text-ink">{p.checkedIn ? "✓ You’re checked in" : "Check-in is open"}</p>
                    <p className="text-sm text-muted">
                      {p.checkedIn ? "See you at the start. Can’t make it after all? Undo it." : "Let the organizer know you’re here and ready to play."}
                    </p>
                  </div>
                  {p.checkedIn ? (
                    <button type="button" disabled={checking !== null} onClick={() => checkIn(p, false)} className="rounded text-xs font-medium text-muted hover:text-ink">
                      {checking === p.key ? "Saving…" : "Undo check-in"}
                    </button>
                  ) : (
                    <Button size="sm" variant="accent" disabled={checking !== null} onClick={() => checkIn(p, true)}>
                      {checking === p.key ? "Checking in…" : "I’m here"}
                    </Button>
                  )}
                  {checkError && <p className="w-full text-sm text-danger">{checkError}</p>}
                </div>
              )}
              {started && p.participantId ? (
                <MyMatches participantId={p.participantId} matches={matches} names={names} />
              ) : (
                <p className="mt-1 text-sm text-muted">
                  {started
                    ? "You're not in a team in the bracket."
                    : p.waitlisted
                      ? p.waitlisted === 1
                        ? "You're next in line. If a spot opens before the start, you move in automatically."
                        : `${p.waitlisted - 1} ahead of you. If spots open before the start, people move in automatically, in the order they joined.`
                      : p.freeAgent
                      ? "You're a free agent. The organizer will put you on a team before the start, or a captain can send you their team link."
                      : "Once the tournament starts, your matches show up here and you can report your own results."}
                </p>
              )}
              <details className="group mt-3">
                <summary className="cursor-pointer list-none text-xs font-medium text-muted hover:text-ink">
                  <span className="group-open:hidden">Use on another device ▸</span>
                  <span className="hidden group-open:inline">Your personal link ▾</span>
                </summary>
                <p className="mb-2 mt-2 text-xs text-muted">Open this link on any device to report from there. Keep it to yourself.</p>
                {/* Only rendered after the effect has run, so window is available. */}
                <CopyField value={playerLink(tournamentId, p.key)} label={`Personal link for ${p.name}`} />
              </details>
            </div>
          ))}
        </Card>
      )}
      {children}
    </PlayersCtx.Provider>
  );
}

const roundName = (m: SlimMatch) =>
  m.bracket === "GRAND_FINAL"
    ? m.round === 1
      ? "Grand final"
      : "Bracket reset"
    : m.bracket === "LOSERS"
      ? `Losers round ${m.round}`
      : m.bracket === "GROUP"
        ? `${groupName(m.group ?? 0)} · Round ${m.round}`
        : m.bracket === "THIRD_PLACE"
          ? "Third-place match"
          : `Round ${m.round}`;

/** A player's next match and their results so far, scores shown from their side. */
function MyMatches({ participantId, matches, names }: { participantId: string; matches: SlimMatch[]; names: Record<string, string> }) {
  const mine = matches.filter((m) => !m.bye && (m.p1 === participantId || m.p2 === participantId));
  const next = mine.find((m) => m.status === "READY") ?? mine.find((m) => m.status === "PENDING");
  const played = mine.filter((m) => m.status === "COMPLETED");
  const wins = played.filter((m) => m.winnerId === participantId).length;
  const opponent = (m: SlimMatch) => {
    const id = m.p1 === participantId ? m.p2 : m.p1;
    return id ? names[id] : null;
  };
  const go = (id: string) => {
    // Re-trigger the bracket's round switch even if the hash is already this match.
    window.location.hash = "";
    window.location.hash = `match-${id}`;
  };

  return (
    <div className="mt-2 space-y-3">
      <div className="rounded-2xl bg-surface-sunken px-4 py-3">
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-subtle">
                {next.status === "READY" ? "Your match is ready" : "Up next"} · {roundName(next)}
              </p>
              <p className="mt-0.5 font-medium text-ink">
                {opponent(next) ? <>vs {opponent(next)}</> : "Waiting to see who you play"}
              </p>
              {(next.at || next.place) && (
                <p className="mt-0.5 text-sm text-muted">
                  {next.at && <LocalTime iso={next.at} className="font-medium text-ink" />}
                  {next.at && next.place && " · "}
                  {next.place}
                </p>
              )}
            </div>
            {next.status === "READY" && (
              <button type="button" onClick={() => go(next.id)} className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-on-ink hover:bg-ink-hover">
                Go to your match
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">{played.length ? "No more matches for you. Thanks for playing!" : "You have no matches in this bracket."}</p>
        )}
      </div>
      {played.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">
            Results · {wins}W {played.length - wins}L
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {played.map((m) => {
              const won = m.winnerId === participantId;
              const [me, them] = m.p1 === participantId ? [m.s1, m.s2] : [m.s2, m.s1];
              return (
                <li
                  key={m.id}
                  className={`rounded-full px-2.5 py-1 text-xs ${won ? "bg-success-tint text-success-tint-ink" : "bg-surface-sunken text-muted"}`}
                >
                  <span className="font-semibold">{won ? "W" : "L"}</span> vs {opponent(m)} <span className="tabular-nums">{me}–{them}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {next?.status === "READY" && <p className="text-xs text-muted">Played it? Use “Report result” on the match. The organizer confirms every result.</p>}
    </div>
  );
}
