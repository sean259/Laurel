"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "../atoms/Alert";
import { Button, ButtonLink } from "../atoms/Button";
import { Input } from "../atoms/Input";
import { Spinner } from "../atoms/Spinner";
import { CopyField } from "../molecules/CopyField";
import { Field } from "../molecules/Field";
import { playerLink, savePlayer } from "@/lib/player-store";
import { MAX_SUBS } from "@/lib/squads";

/**
 * Sign up for a tournament: your name, or for squad tournaments (squadSize > 0) a team name with
 * its players. The person signing up gets the personal link (for squads: the captain's).
 */
export function JoinForm({ tournamentId, teams, squadSize = 0 }: { tournamentId: string; teams: boolean; squadSize?: number }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const squad = squadSize > 0;
  const [members, setMembers] = useState<string[]>(() => Array(squadSize).fill(""));
  const filled = members.map((m) => m.trim()).filter(Boolean);
  const canSend = name.trim() !== "" && (!squad || filled.length >= squadSize);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<{ name: string; key: string | null } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(squad ? { team: name, members: filled } : { name }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Could not sign up");
      return;
    }
    // The player's key for reporting their own results: remembered in this browser, and shown as a link.
    const { key } = (await res.json().catch(() => ({}))) as { key?: string };
    if (key) savePlayer(tournamentId, { name: name.trim(), key });
    setJoined({ name: name.trim(), key: key ?? null });
    router.refresh();
  }

  if (joined) {
    return (
      <div role="status" className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-success-soft text-success">
          <svg aria-hidden viewBox="0 0 16 16" className="h-6 w-6" fill="currentColor">
            <path d="M6.4 11.2 3.2 8l-1.1 1.1 4.3 4.3 8-8-1.1-1.1z" />
          </svg>
        </div>
        <p className="mt-4 font-display text-2xl font-semibold text-ink">{squad ? `${joined.name} is in!` : <>You&apos;re in, {joined.name}!</>}</p>
        <p className="mt-2 text-muted">
          {squad
            ? "Your team will show up in the bracket when the organizer starts the tournament."
            : teams
            ? "The organizer will mix everyone into random teams before the start."
            : "You'll show up in the bracket when the organizer starts the tournament."}
        </p>
        {joined.key && (
          <div className="mt-6 rounded-2xl border border-line bg-canvas p-4 text-left">
            <p className="text-sm font-medium text-ink">{squad ? "Your captain's link" : "Your personal link"}</p>
            <p className="mb-3 mt-1 text-sm text-muted">
              {squad
                ? "This browser remembers your team, so you can report your team's results from the tournament page. Save this link to do it from another device, or share it with a teammate who'll report instead."
                : "This browser remembers you, so you can report your match results from the tournament page. Save this link to do it from another device."}{" "}
              Keep it private: anyone with it can report for {squad ? "your team" : "you"}.
            </p>
            <CopyField value={playerLink(tournamentId, joined.key)} label={`Personal link for ${joined.name}`} />
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href={`/tournaments/${tournamentId}`}>View tournament</ButtonLink>
          <Button
            variant="secondary"
            onClick={() => {
              setJoined(null);
              setName("");
              setMembers(Array(squadSize).fill(""));
            }}
          >
            {squad ? "Sign up another team" : "Sign up someone else"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={squad ? "Team name" : "Your name"} hint={squad ? "This is how your team appears in the bracket." : "This is how you'll appear in the bracket."}>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
          autoFocus
          autoComplete={squad ? "off" : "nickname"}
          placeholder={squad ? "e.g. Night Owls" : "e.g. Aurora"}
        />
      </Field>
      {squad && (
        <fieldset>
          <legend className="text-sm font-medium text-ink">Players</legend>
          <p className="mt-0.5 text-xs text-subtle">
            {squadSize} players, plus up to {MAX_SUBS} subs. Put yourself first if you&apos;re playing.
          </p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {members.map((m, i) => (
              <li key={i} className="flex items-center gap-2">
                <span aria-hidden className="w-9 shrink-0 text-right text-xs tabular-nums text-subtle">
                  {i < squadSize ? i + 1 : "Sub"}
                </span>
                <Input
                  value={m}
                  onChange={(e) => setMembers(members.map((x, j) => (j === i ? e.target.value : x)))}
                  required={i < squadSize}
                  maxLength={60}
                  compact
                  aria-label={i < squadSize ? `Player ${i + 1}` : `Substitute ${i - squadSize + 1}`}
                  placeholder={i < squadSize ? `Player ${i + 1}` : "Optional"}
                />
              </li>
            ))}
          </ol>
          {members.length < squadSize + MAX_SUBS && (
            <button type="button" onClick={() => setMembers([...members, ""])} className="mt-2 rounded text-xs font-medium text-accent-ink hover:underline">
              + Add a sub
            </button>
          )}
        </fieldset>
      )}
      {error && <Alert>{error}</Alert>}
      <Button type="submit" variant="accent" size="lg" block disabled={busy || !canSend}>
        {busy && <Spinner />}
        {busy ? "Signing up…" : squad ? "Sign up our team" : "Sign me up"}
      </Button>
    </form>
  );
}
