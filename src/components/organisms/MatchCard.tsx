"use client";

import type { Match } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../atoms/Button";
import { ErrorText } from "../atoms/Alert";
import { useMe } from "./PlayerContext";
import { ReportDecision } from "./ReportsToConfirm";
import { seriesError, winsNeeded } from "@/lib/series";
import { tally } from "@/lib/series-games";
import { toLocalInput } from "@/lib/local-input";
import { LocalTime } from "../molecules/LocalTime";

const pickStyle = (on: boolean) =>
  `block w-full rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
    on ? "border-accent-strong bg-accent text-on-accent" : "border-line-strong bg-surface text-ink hover:border-line-hover hover:bg-canvas"
  }`;

const scoreInput =
  "h-9 w-14 rounded-lg border border-line-strong bg-surface px-2 text-center text-sm tabular-nums text-ink outline-none focus:border-accent-strong focus:ring-4 focus:ring-accent-strong/20";

export function MatchCard({
  match,
  names,
  canManage,
  bestOf = 1,
  rosters,
}: {
  /** Team games: each team's players, for picking the match MVP. */
  rosters?: Record<string, string[]>;
  match: Match;
  names: Record<string, string>;
  canManage: boolean;
  /** Match length: 1 = single game, 3/5/7 = best-of series entered as games won. */
  bestOf?: number;
}) {
  const router = useRouter();
  const [s1, setS1] = useState("");
  const [s2, setS2] = useState("");
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [when, setWhen] = useState("");
  const [where, setWhere] = useState("");

  const ready = match.status === "READY";
  const done = match.status === "COMPLETED";
  const editable = done && !match.bye && canManage;
  // A player of this match, recognized from a key saved in this browser, can send in the result.
  const me = useMe().find((p) => p.participantId !== null && (p.participantId === match.participant1Id || p.participantId === match.participant2Id));
  const canReport = ready && !canManage && me !== undefined;
  const myId = me?.participantId ?? null;
  const reported = ready && match.reportedScore1 !== null && match.reportedScore2 !== null;
  // Best-of series are entered game by game; the full final-score picker is one tap away.
  const [fullForm, setFullForm] = useState(false);
  const bothIn = !!match.participant1Id && !!match.participant2Id;
  const gameByGame = ready && canManage && bestOf > 1 && bothIn && !editing && !fullForm;
  const live = ready && bestOf > 1 && match.games.length > 0;
  const [g1, g2] = tally(match.games);
  const showForm = (ready && canManage && !gameByGame) || editing || (canReport && reporting);
  // Say what's wrong with a score (a tie, or not a finished best-of series) before the server has to.
  const problem = s1 !== "" && s2 !== "" ? seriesError(bestOf, Number(s1), Number(s2)) : null;
  const series = bestOf > 1;
  const need = winsNeeded(bestOf);
  const n1 = names[match.participant1Id ?? ""] ?? "TBD";
  const n2 = names[match.participant2Id ?? ""] ?? "TBD";
  // Single game: tap the winner (saved as 1–0), or type the real final score.
  const [exact, setExact] = useState(false);
  const pick = (a: number, b: number) => {
    setS1(String(a));
    setS2(String(b));
    setError(null);
  };
  const summary =
    s1 !== "" && s2 !== "" && Number(s1) !== Number(s2)
      ? `${Number(s1) > Number(s2) ? n1 : n2} wins${series || exact ? ` ${Math.max(Number(s1), Number(s2))}–${Math.min(Number(s1), Number(s2))}` : ""}`
      : null;

  function startEditing() {
    setS1(String(match.score1 ?? ""));
    setS2(String(match.score2 ?? ""));
    // A single game saved with a real score (not just a winner's 1–0) opens on the score fields.
    setExact(!series && !((match.score1 === 1 && match.score2 === 0) || (match.score1 === 0 && match.score2 === 1)));
    setError(null);
    setEditing(true);
  }

  async function send(url: string, init: RequestInit) {
    setError(null);
    setBusy(true);
    const res = await fetch(url, init);
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Failed");
      return;
    }
    setEditing(false);
    setReporting(false);
    setS1("");
    setS2("");
    router.refresh();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (reporting) {
      send(`/api/matches/${match.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: me?.key, score1: Number(s1), score2: Number(s2) }),
      });
      return;
    }
    send(`/api/matches/${match.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score1: Number(s1), score2: Number(s2) }),
    });
  }

  const undo = () => send(`/api/matches/${match.id}/undo`, { method: "POST" });

  const scheduled = match.scheduledAt !== null || match.location !== null;
  const canSchedule = canManage && !match.bye && !done;

  function openSchedule() {
    setWhen(match.scheduledAt ? toLocalInput(new Date(match.scheduledAt).toISOString()) : "");
    setWhere(match.location ?? "");
    setError(null);
    setScheduling(true);
  }

  async function saveSchedule(clear = false) {
    // The input holds local time without a zone; Date reads it as local, toISOString adds the zone.
    const body = clear ? { scheduledAt: null, location: null } : { scheduledAt: when ? new Date(when).toISOString() : null, location: where.trim() || null };
    await send(`/api/matches/${match.id}/schedule`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setScheduling(false);
  }

  const scheduleStrip = scheduling ? (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveSchedule();
      }}
      className="space-y-1.5 border-b border-line bg-canvas px-2.5 py-2"
    >
      <input
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        aria-label="Match time"
        className="h-8 w-full rounded-lg border border-line-strong bg-surface px-2 text-xs text-ink outline-none focus:border-accent-strong"
      />
      <input
        value={where}
        onChange={(e) => setWhere(e.target.value)}
        maxLength={80}
        placeholder="Place: Court 2, Table 4, lobby code…"
        aria-label="Match place"
        className="h-8 w-full rounded-lg border border-line-strong bg-surface px-2 text-xs text-ink outline-none focus:border-accent-strong"
      />
      <div className="flex items-center gap-2 text-xs">
        {scheduled && (
          <button type="button" onClick={() => saveSchedule(true)} disabled={busy} className="rounded font-medium text-danger hover:underline">
            Clear
          </button>
        )}
        <button type="button" onClick={() => setScheduling(false)} className="ml-auto rounded font-medium text-muted hover:text-ink">
          Cancel
        </button>
        <Button type="submit" size="sm" disabled={busy || (!when && !where.trim())}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  ) : scheduled ? (
    <div className="flex items-center gap-1.5 border-b border-line bg-surface-sunken/60 px-3 py-1 text-[11px] text-muted">
      <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="8" cy="8" r="6.2" />
        <path d="M8 4.6V8l2.2 1.4" strokeLinecap="round" />
      </svg>
      <span className="min-w-0 truncate">
        {match.scheduledAt && <LocalTime iso={new Date(match.scheduledAt).toISOString()} className="font-medium text-ink" />}
        {match.scheduledAt && match.location && " · "}
        {match.location}
      </span>
      {canSchedule && (
        <button type="button" onClick={openSchedule} className="ml-auto shrink-0 rounded font-medium text-accent-ink hover:underline">
          Edit
        </button>
      )}
    </div>
  ) : canSchedule ? (
    <button
      type="button"
      onClick={openSchedule}
      className="block w-full border-b border-dashed border-line px-3 py-1 text-left text-[11px] font-medium text-subtle transition-colors hover:bg-canvas hover:text-ink"
    >
      + Time &amp; place
    </button>
  ) : null;

  const row = (pid: string | null, score: number | null) => {
    const won = done && pid !== null && pid === match.winnerId;
    const lost = done && pid !== null && !won;
    return (
      <div className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${won ? "bg-accent-soft" : ""}`}>
        <span
          className={`flex min-w-0 items-center gap-1.5 ${
            won ? "font-semibold text-ink" : lost ? "text-subtle" : pid ? "text-ink" : "italic text-subtle"
          }`}
        >
          <span className="truncate">{pid ? names[pid] : match.bye ? "Bye" : "TBD"}</span>
          {pid !== null && pid === myId && (
            <span className="shrink-0 rounded-full bg-accent-tint px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-accent-tint-ink">
              You
            </span>
          )}
          {won && (
            <>
              <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-accent-ink" fill="currentColor">
                <path d="M6.4 11.2 3.2 8l-1.1 1.1 4.3 4.3 8-8-1.1-1.1z" />
              </svg>
              <span className="sr-only">(winner)</span>
            </>
          )}
        </span>
        <span className={`tabular-nums ${won ? "font-semibold text-accent-ink" : live ? "font-semibold text-ink" : "text-subtle"}`}>
          {score ?? (live ? (pid === match.participant1Id ? g1 : g2) : "")}
        </span>
      </div>
    );
  };

  const players = (
    <>
      {row(match.participant1Id, match.score1)}
      <div className="border-t border-line" />
      {row(match.participant2Id, match.score2)}
    </>
  );

  const frame = match.bye
    ? "border-dashed border-line bg-canvas"
    : showForm || ready
      ? `border-accent bg-surface ring-4 ring-accent/15 ${ready && !showForm ? "season-ready" : ""}`
      : "border-line bg-surface shadow-sm";

  return (
    <div id={`match-${match.id}`} className={`w-full overflow-hidden rounded-xl border text-left ${frame} ${myId ? "bk-mine" : ""}`}>
      {scheduleStrip}
      {live && (
        <div className="flex items-center gap-1.5 border-b border-line bg-accent-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-ink">
          <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          Live · Game {match.games.length + 1} · Bo{bestOf}
        </div>
      )}
      {editable && !editing ? (
        <button
          type="button"
          onClick={startEditing}
          aria-label={`Edit result: ${names[match.participant1Id!]} ${match.score1}, ${names[match.participant2Id!]} ${match.score2}`}
          title="Edit or undo this result"
          className="block w-full text-left transition-colors hover:bg-canvas focus-visible:outline-offset-[-2px]"
        >
          {players}
        </button>
      ) : (
        players
      )}

      {done && !match.bye && rosters && (match.mvp || canManage) && (
        <MvpStrip
          matchId={match.id}
          mvp={match.mvp}
          canManage={canManage}
          teams={[match.participant1Id, match.participant2Id].flatMap((pid) => (pid && rosters[pid]?.length ? [{ name: names[pid], players: rosters[pid] }] : []))}
        />
      )}

      {reported && !(canReport && reporting) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-accent-soft px-3 py-2 text-xs">
          <span className="text-muted">
            {canManage || me ? (
              <>
                Reported{" "}
                <span className="font-semibold tabular-nums text-ink">
                  {match.reportedScore1}–{match.reportedScore2}
                </span>{" "}
                by {match.reportedBy}
                {!canManage && " · waiting for the organizer"}
              </>
            ) : (
              "Result reported · waiting for the organizer"
            )}
          </span>
          {canManage ? (
            <ReportDecision matchId={match.id} score1={match.reportedScore1!} score2={match.reportedScore2!} compact />
          ) : (
            canReport && (
              <button type="button" onClick={() => setReporting(true)} className="rounded font-medium text-accent-ink hover:underline">
                Change
              </button>
            )
          )}
        </div>
      )}

      {canReport && !reported && !reporting && (
        <div className="border-t border-line bg-canvas px-2.5 py-2">
          <Button size="sm" variant="secondary" block onClick={() => setReporting(true)}>
            Report result
          </Button>
        </div>
      )}

      {gameByGame && (
        <GameStrip
          matchId={match.id}
          game={match.games.length + 1}
          n1={n1}
          n2={n2}
          canTakeBack={match.games.length > 0}
          onFullForm={() => setFullForm(true)}
        />
      )}

      {showForm && (
        <form onSubmit={save} className="space-y-2 border-t border-line bg-canvas px-2.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-subtle">
            {series ? `Who won the series? · Best of ${bestOf}` : "Who won?"}
          </p>
          {series ? (
            // Every valid series result, one tap each: e.g. Bo3 = 2–0, 2–1 for either side.
            <div className="grid grid-cols-2 gap-1.5">
              {([1, 2] as const).map((side) => (
                <div key={side} className="min-w-0 space-y-1">
                  <p className="truncate text-[11px] font-medium text-muted">{side === 1 ? n1 : n2} wins</p>
                  {Array.from({ length: need }, (_, l) => (side === 1 ? [need, l] : [l, need])).map(([a, b]) => (
                    <button
                      key={`${a}-${b}`}
                      type="button"
                      onClick={() => pick(a, b)}
                      aria-pressed={s1 === String(a) && s2 === String(b)}
                      aria-label={`${side === 1 ? n1 : n2} wins ${Math.max(a, b)}–${Math.min(a, b)}`}
                      className={pickStyle(s1 === String(a) && s2 === String(b))}
                    >
                      <span className="tabular-nums">{Math.max(a, b)}–{Math.min(a, b)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <>
              {!exact && (
                <div className="grid grid-cols-2 gap-1.5">
                  {([1, 2] as const).map((side) => {
                    const on = s1 !== "" && s2 !== "" && (side === 1 ? Number(s1) > Number(s2) : Number(s2) > Number(s1));
                    return (
                      <button key={side} type="button" onClick={() => (side === 1 ? pick(1, 0) : pick(0, 1))} aria-pressed={on} className={pickStyle(on)}>
                        <span className="block truncate">{side === 1 ? n1 : n2}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {exact ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-muted">Final score: points, goals, rounds… whatever your game counts. Higher wins.</p>
                  {([1, 2] as const).map((side) => (
                    <label key={side} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{side === 1 ? n1 : n2}</span>
                      <input
                        value={side === 1 ? s1 : s2}
                        onChange={(e) => (side === 1 ? setS1(e.target.value) : setS2(e.target.value))}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        required
                        autoFocus={side === 1}
                        aria-label={`Score for ${side === 1 ? n1 : n2}`}
                        className={scoreInput}
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setExact(false);
                      setS1("");
                      setS2("");
                    }}
                    className="rounded text-[11px] font-medium text-muted hover:text-ink"
                  >
                    Just pick the winner instead
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setExact(true)} className="rounded text-[11px] font-medium text-accent-ink hover:underline">
                  + Add the final score (optional)
                </button>
              )}
            </>
          )}

          <div className="flex items-center gap-2 border-t border-line pt-2">
            <p className="min-w-0 flex-1 text-[11px] leading-snug text-muted">
              {problem ?? (summary ? <span className="font-medium text-ink">{summary}</span> : series ? "Tap the final series score." : "Tap the winner.")}
            </p>
            <Button type="submit" size="sm" disabled={busy || problem !== null || s1 === "" || s2 === ""}>
              {busy ? (reporting ? "Sending…" : "Saving…") : reporting ? "Send" : "Save"}
            </Button>
          </div>
          {reporting && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted">The organizer confirms it before it counts.</span>
              <button
                type="button"
                onClick={() => {
                  setReporting(false);
                  setError(null);
                }}
                className="rounded font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}
          {editing && (
            <div className="flex items-center justify-between text-xs">
              <button type="button" onClick={undo} disabled={busy} className="rounded font-medium text-danger hover:underline">
                Undo result
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
                className="rounded font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      )}
      {error && (
        <div className="px-3 pb-2 pt-1">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </div>
  );
}

/** "★ MVP Ana" under a finished team match; organizers pick it from either roster. */
function MvpStrip({ matchId, mvp, canManage, teams }: { matchId: string; mvp: string | null; canManage: boolean; teams: { name: string; players: string[] }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function save(name: string) {
    setBusy(true);
    setError(false);
    const res = await fetch(`/api/matches/${matchId}/mvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name || null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setError(true);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2 border-t border-line px-3 py-1.5 text-xs">
      <span aria-hidden className="text-amber-500">★</span>
      <span className="font-semibold uppercase tracking-wide text-muted">MVP</span>
      {canManage && teams.length > 0 ? (
        <select
          value={mvp ?? ""}
          disabled={busy}
          onChange={(e) => save(e.target.value)}
          aria-label="Player of the match"
          className="min-w-0 flex-1 truncate rounded-md bg-transparent py-0.5 font-medium text-ink outline-none hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-accent"
        >
          <option value="">{mvp ? "No MVP" : "Pick the player of the match…"}</option>
          {teams.map((t) => (
            <optgroup key={t.name} label={t.name}>
              {t.players.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      ) : (
        <span className="truncate font-medium text-ink">{mvp}</span>
      )}
      {error && <span className="text-danger">Not saved</span>}
    </div>
  );
}

/** Organizers, best-of series: tap who won each game; the deciding game saves the match. */
function GameStrip({ matchId, game, n1, n2, canTakeBack, onFullForm }: { matchId: string; game: number; n1: string; n2: string; canTakeBack: boolean; onFullForm: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(method: "POST" | "DELETE", winner?: 1 | 2) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/matches/${matchId}/games`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: winner ? JSON.stringify({ winner }) : undefined,
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setError((res && (await res.json().catch(() => ({}))).error) || "Couldn't save. Check your connection.");
    router.refresh();
  }

  return (
    <div className="space-y-2 border-t border-line bg-canvas px-2.5 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Game {game} · who won it?</p>
      <div className="grid grid-cols-2 gap-1.5">
        {([1, 2] as const).map((side) => (
          <button
            key={side}
            type="button"
            disabled={busy}
            onClick={() => send("POST", side)}
            aria-label={`${side === 1 ? n1 : n2} won game ${game}`}
            className="truncate rounded-lg border border-line bg-surface px-2 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent-soft disabled:opacity-50"
          >
            {side === 1 ? n1 : n2}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        {canTakeBack ? (
          <button type="button" disabled={busy} onClick={() => send("DELETE")} className="rounded font-medium text-muted hover:text-ink">
            ↶ Take back game {game - 1}
          </button>
        ) : (
          <span className="text-subtle">The series ends by itself when someone wins it.</span>
        )}
        <button type="button" onClick={onFullForm} className="rounded font-medium text-accent-ink hover:underline">
          Enter the final score
        </button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
