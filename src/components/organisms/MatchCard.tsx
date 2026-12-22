"use client";

import type { Match } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../atoms/Button";
import { ErrorText } from "../atoms/Alert";
import { useMe } from "./PlayerContext";
import { ReportDecision } from "./ReportsToConfirm";
import { seriesError, winsNeeded } from "@/lib/series";
import { toLocalInput } from "@/lib/local-input";
import { LocalTime } from "../molecules/LocalTime";

const scoreInput =
  "h-9 w-14 rounded-lg border border-line-strong bg-surface px-2 text-center text-sm tabular-nums text-ink outline-none focus:border-accent-strong focus:ring-4 focus:ring-accent-strong/20";

export function MatchCard({
  match,
  names,
  canManage,
  bestOf = 1,
}: {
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
  const showForm = (ready && canManage) || editing || (canReport && reporting);
  // Say what's wrong with a score (a tie, or not a finished best-of series) before the server has to.
  const problem = s1 !== "" && s2 !== "" ? seriesError(bestOf, Number(s1), Number(s2)) : null;
  const maxScore = bestOf > 1 ? winsNeeded(bestOf) : undefined;

  function startEditing() {
    setS1(String(match.score1 ?? ""));
    setS2(String(match.score2 ?? ""));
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
        <span className={`tabular-nums ${won ? "font-semibold text-accent-ink" : "text-subtle"}`}>{score ?? ""}</span>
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

      {showForm && (
        <form onSubmit={save} className="border-t border-line bg-canvas px-2.5 py-2">
          <div className="flex items-center gap-1.5">
            <input
              value={s1}
              onChange={(e) => setS1(e.target.value)}
              type="number"
              inputMode="numeric"
              min={0}
              max={maxScore}
              required
              autoFocus={editing || reporting}
              aria-label={`Score for ${names[match.participant1Id!]}`}
              className={scoreInput}
            />
            <span aria-hidden className="text-subtle">
              –
            </span>
            <input
              value={s2}
              onChange={(e) => setS2(e.target.value)}
              type="number"
              inputMode="numeric"
              min={0}
              max={maxScore}
              required
              aria-label={`Score for ${names[match.participant2Id!]}`}
              className={scoreInput}
            />
            <Button type="submit" size="sm" disabled={busy || problem !== null} className="ml-auto">
              {busy ? (reporting ? "Sending…" : "Saving…") : reporting ? "Send" : "Save"}
            </Button>
          </div>
          {problem ? (
            <p className="mt-1.5 text-xs text-muted">{problem}</p>
          ) : (
            bestOf > 1 && <p className="mt-1.5 text-xs text-subtle">Games won · first to {winsNeeded(bestOf)}</p>
          )}
          {reporting && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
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
            <div className="mt-2 flex items-center justify-between text-xs">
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
