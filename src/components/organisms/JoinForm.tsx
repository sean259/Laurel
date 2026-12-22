"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "../atoms/Alert";
import { Button, ButtonLink } from "../atoms/Button";
import { Input, Select } from "../atoms/Input";
import { Spinner } from "../atoms/Spinner";
import { CopyField } from "../molecules/CopyField";
import { Field } from "../molecules/Field";
import { playerLink, savePlayer, savedPlayers, teamLink } from "@/lib/player-store";
import { MAX_SUBS } from "@/lib/squads";

/** The team a squad invite link points to. */
export type InviteTeam = { code: string; name: string; have: number };

type Mode = "solo" | "team" | "agent" | "invite";
type Joined = { name: string; key: string | null; mode: Mode; invite?: string; short?: number; waitlisted?: number };

/**
 * Sign up for a tournament. Solo and random teams: your name. Squads (squadSize > 0): sign up a
 * team (the players you know so far; the rest join from the team's invite link), sign up as a free
 * agent looking for a team, or, from an invite link, join that team.
 */
export function JoinForm({
  tournamentId,
  teams,
  squadSize = 0,
  invite,
  canAddTeam = true,
  roles = [],
  full = false,
}: {
  tournamentId: string;
  teams: boolean;
  squadSize?: number;
  invite?: InviteTeam;
  /** Squads: false when the team spots are full (people can still join teams or be free agents). */
  canAddTeam?: boolean;
  /** Squads: roles players can pick (empty = no role pickers). */
  roles?: string[];
  /** Every spot is taken: new entries (players, or teams for squads) join the waitlist. */
  full?: boolean;
}) {
  const router = useRouter();
  const squad = squadSize > 0;
  const [mode, setMode] = useState<Mode>(!squad ? "solo" : invite ? "invite" : canAddTeam ? "team" : "agent");
  const [name, setName] = useState("");
  const [members, setMembers] = useState<string[]>(() => Array(squadSize).fill(""));
  const [memberRoles, setMemberRoles] = useState<string[]>(() => Array(squadSize).fill(""));
  const [role, setRole] = useState("");
  const hasRoles = squad && roles.length > 0;
  // Random teams with roles: players say what they play, and the teams are mixed to balance roles.
  const poolRoles = teams && roles.length > 0;
  const filled = members.map((m) => m.trim()).filter(Boolean);
  const canSend = name.trim() !== "" && (mode !== "team" || filled.length >= 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<Joined | null>(null);

  function body() {
    if (mode === "team") {
      const kept = members.map((m, i) => [m.trim(), memberRoles[i] ?? ""] as const).filter(([m]) => m);
      return { team: name, members: kept.map(([m]) => m), ...(hasRoles && { roles: kept.map(([, r]) => r) }) };
    }
    if (mode === "agent") return { freeAgent: true, name, ...(role && { role }) };
    if (mode === "invite") {
      // A free agent moving onto this team proves it's them with the key saved at sign-up.
      const saved = savedPlayers(tournamentId);
      const mine = saved.find((p) => p.name.toLowerCase() === name.trim().toLowerCase()) ?? saved[0];
      return { invite: invite!.code, name, ...(role && { role }), ...(mine && { key: mine.key }) };
    }
    return { name, ...(poolRoles && role && { role }) };
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${tournamentId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body()),
      });
      if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Could not sign up");
      // The key for reporting results: remembered in this browser, and shown as a link.
      const data = (await res.json().catch(() => ({}))) as { key?: string; invite?: string; short?: number; waitlisted?: number };
      if (data.key) savePlayer(tournamentId, { name: name.trim(), key: data.key });
      setJoined({ name: name.trim(), key: data.key ?? null, mode, invite: data.invite, short: data.short, waitlisted: data.waitlisted });
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (joined) return <Success tournamentId={tournamentId} joined={joined} teams={teams} team={invite?.name} onAgain={() => {
    setJoined(null);
    setName("");
    setMembers(Array(squadSize).fill(""));
    setMemberRoles(Array(squadSize).fill(""));
    setRole("");
  }} />;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {squad && mode !== "invite" && (
        <div role="radiogroup" aria-label="How are you signing up?" className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-sunken p-1">
          {(
            [
              ["team", "Sign up a team", canAddTeam],
              ["agent", "I need a team", true],
            ] as const
          ).map(([m, label, enabled]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              disabled={!enabled}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`rounded-xl px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                mode === m ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {squad && !canAddTeam && mode !== "invite" && (
        <p className="text-xs text-muted">All team spots are taken, but you can still sign up as a free agent to fill a team that&apos;s short.</p>
      )}
      {full && (mode === "solo" || mode === "team") && (
        <p className="rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted">
          <span className="font-medium text-ink">All spots are taken.</span> Sign up to join the waitlist: if a spot opens, the next {squad ? "team" : "person"} in
          line moves in automatically.{squad && " You can also sign up as a free agent to fill a team that's short."}
        </p>
      )}

      {mode === "invite" && invite && (
        <div className="rounded-2xl bg-accent-soft px-4 py-3 text-center">
          <p className="text-sm text-muted">You&apos;re invited to join</p>
          <p className="font-display text-2xl font-semibold text-ink">{invite.name}</p>
          <p className="mt-0.5 text-xs text-muted">
            {invite.have} of {squadSize} players so far{invite.have >= squadSize ? " · you'd join as a sub" : ""}
          </p>
        </div>
      )}
      {mode === "agent" && (
        <p className="text-sm text-muted">
          No team yet? Add your name to the free agent list. The organizer puts free agents into teams before the start, and captains can invite you to theirs.
        </p>
      )}

      <Field
        label={mode === "team" ? "Team name" : "Your name"}
        hint={mode === "team" ? "This is how your team appears in the bracket." : mode === "solo" ? "This is how you'll appear in the bracket." : undefined}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
          autoFocus
          autoComplete={mode === "team" ? "off" : "nickname"}
          placeholder={mode === "team" ? "e.g. Night Owls" : "e.g. Aurora"}
        />
      </Field>

      {poolRoles && (
        <Field label="Your role" optional hint="Teams are mixed so each one gets a fair spread of roles.">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Any role, I&apos;m flexible</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {hasRoles && (mode === "invite" || mode === "agent") && (
        <Field label={mode === "agent" ? "Preferred role" : "Your role"} optional>
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">{mode === "agent" ? "Any role" : "Not decided"}</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {mode === "team" && (
        <fieldset>
          <legend className="text-sm font-medium text-ink">Players</legend>
          <p className="mt-0.5 text-xs text-subtle">
            {squadSize} players, plus up to {MAX_SUBS} subs. Only know some names? Fill in what you have: you&apos;ll get a team link for the rest to join.
          </p>
          <ol className={`mt-3 grid gap-2 ${hasRoles ? "" : "sm:grid-cols-2"}`}>
            {members.map((m, i) => (
              <li key={i} className="flex items-center gap-2">
                <span aria-hidden className="w-9 shrink-0 text-right text-xs tabular-nums text-subtle">
                  {i < squadSize ? i + 1 : "Sub"}
                </span>
                <Input
                  value={m}
                  onChange={(e) => setMembers(members.map((x, j) => (j === i ? e.target.value : x)))}
                  required={i === 0}
                  maxLength={60}
                  compact
                  aria-label={i < squadSize ? `Player ${i + 1}` : `Substitute ${i - squadSize + 1}`}
                  placeholder={i === 0 ? "You, if you're playing" : i < squadSize ? "Optional" : "Sub (optional)"}
                />
                {hasRoles && (
                  <div className="w-40 shrink-0">
                    <Select
                      compact
                      value={memberRoles[i] ?? ""}
                      onChange={(e) => setMemberRoles(Object.assign([...members.map((_, j) => memberRoles[j] ?? "")], { [i]: e.target.value }))}
                      aria-label={`Role for player ${i + 1}`}
                    >
                      <option value="">Role…</option>
                      {roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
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
        {busy
          ? "Signing up…"
          : full && (mode === "solo" || mode === "team")
            ? "Join the waitlist"
            : mode === "team"
            ? filled.length < squadSize && filled.length > 0
              ? `Sign up with ${filled.length} of ${squadSize} players`
              : "Sign up our team"
            : mode === "invite"
              ? `Join ${invite?.name}`
              : mode === "agent"
                ? "Add me as a free agent"
                : "Sign me up"}
      </Button>
    </form>
  );
}

function Success({ tournamentId, joined, teams, team, onAgain }: { tournamentId: string; joined: Joined; teams: boolean; team?: string; onAgain: () => void }) {
  const { mode } = joined;
  if (joined.waitlisted) return <Waitlisted tournamentId={tournamentId} joined={joined} onAgain={onAgain} />;
  const title = mode === "team" ? `${joined.name} is in!` : mode === "invite" ? `You're on ${team}!` : mode === "agent" ? "You're on the free agent list" : `You're in, ${joined.name}!`;
  const body =
    mode === "team"
      ? joined.short
        ? `Your team needs ${joined.short} more ${joined.short === 1 ? "player" : "players"} before the start. Send them your team link.`
        : "Your team will show up in the bracket when the organizer starts the tournament."
      : mode === "invite"
        ? "You'll play for your team when the organizer starts the tournament."
        : mode === "agent"
          ? "The organizer will put you on a team before the start. If a captain sends you their team link, open it to join their team."
          : teams
            ? "The organizer will mix everyone into random teams before the start."
            : "You'll show up in the bracket when the organizer starts the tournament.";

  return (
    <div role="status" className="text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-success-soft text-success">
        <svg aria-hidden viewBox="0 0 16 16" className="h-6 w-6" fill="currentColor">
          <path d="M6.4 11.2 3.2 8l-1.1 1.1 4.3 4.3 8-8-1.1-1.1z" />
        </svg>
      </div>
      <p className="mt-4 font-display text-2xl font-semibold text-ink">{title}</p>
      <p className="mt-2 text-muted">{body}</p>
      {joined.invite && (
        <div className="mt-6 rounded-2xl border border-accent/40 bg-accent-soft p-4 text-left">
          <p className="text-sm font-medium text-ink">Team invite link</p>
          <p className="mb-3 mt-1 text-sm text-muted">Teammates open this to add their own name to {joined.name}. Share it in your team chat.</p>
          <CopyField value={teamLink(tournamentId, joined.invite)} label={`Invite link for ${joined.name}`} />
        </div>
      )}
      {joined.key && (
        <div className="mt-4 rounded-2xl border border-line bg-canvas p-4 text-left">
          <p className="text-sm font-medium text-ink">{mode === "team" ? "Your captain's link" : "Your personal link"}</p>
          <p className="mb-3 mt-1 text-sm text-muted">
            This browser remembers you, so you can {mode === "agent" ? "see when you're on a team and" : ""} report results from the tournament page. Save
            this link to do it from another device. Keep it private: anyone with it can report for {mode === "team" ? "your team" : "you"}.
          </p>
          <CopyField value={playerLink(tournamentId, joined.key)} label={`Personal link for ${joined.name}`} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href={`/tournaments/${tournamentId}`}>View tournament</ButtonLink>
        {mode !== "invite" && (
          <Button variant="secondary" onClick={onAgain}>
            {mode === "team" ? "Sign up another team" : "Sign up someone else"}
          </Button>
        )}
      </div>
    </div>
  );
}

function Waitlisted({ tournamentId, joined, onAgain }: { tournamentId: string; joined: Joined; onAgain: () => void }) {
  return (
    <div role="status" className="text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent-tint font-display text-lg font-semibold text-accent-tint-ink">#{joined.waitlisted}</div>
      <p className="mt-4 font-display text-2xl font-semibold text-ink">{joined.mode === "team" ? `${joined.name} is` : "You're"} #{joined.waitlisted} on the waitlist</p>
      <p className="mt-2 text-muted">
        If a spot opens before the start, the next in line moves in automatically. Check the tournament page to see your place.
      </p>
      {joined.key && (
        <div className="mt-6 rounded-2xl border border-line bg-canvas p-4 text-left">
          <p className="text-sm font-medium text-ink">Your personal link</p>
          <p className="mb-3 mt-1 text-sm text-muted">This browser remembers you. Save this link to check your place (and play, once you&apos;re in) from another device.</p>
          <CopyField value={playerLink(tournamentId, joined.key)} label={`Personal link for ${joined.name}`} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href={`/tournaments/${tournamentId}`}>View tournament</ButtonLink>
        <Button variant="secondary" onClick={onAgain}>
          Sign up someone else
        </Button>
      </div>
    </div>
  );
}
