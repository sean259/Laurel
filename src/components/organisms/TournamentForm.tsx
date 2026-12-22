"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Format } from "@/lib/engine";
import { FORMATS, VISIBILITIES, type Visibility } from "@/lib/formats";
import { ADVANCE_OPTIONS, GROUP_COUNTS, groupsError } from "@/lib/groups";
import { BEST_OF_OPTIONS, bestOfLabel } from "@/lib/series";
import { GAMES, findGame, presetSummary, type GamePreset } from "@/lib/games";
import { MAX_SUBS } from "@/lib/squads";
import { teamCount } from "@/lib/teams";
import { ACCENTS, swatch } from "@/lib/accents";
import { BannerUpload } from "../molecules/BannerUpload";
import { FEE_MAX, MAX_ENTRIES, MAX_PRIZES, MAX_TEAM_SIZE, PRIZE_MAX, RULES_MAX, entriesError, minEntries, type TeamMode } from "@/lib/validation";
import { ordinal as placeLabel } from "@/lib/ordinal";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Input, Select, Textarea } from "../atoms/Input";
import { Spinner } from "../atoms/Spinner";
import { Field } from "../molecules/Field";

/** Selectable card used for the format radios and the sign-up checkbox. */
const choiceCard =
  "relative cursor-pointer rounded-2xl border border-line bg-surface p-4 transition hover:border-line-hover has-[:checked]:border-accent-strong has-[:checked]:bg-accent-soft has-[:checked]:ring-4 has-[:checked]:ring-accent-strong/15 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:[outline-style:solid]";

const parse = (text: string) =>
  text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

type Existing = {
  id: string;
  name: string;
  game: string | null;
  format: Format;
  teamSize: number;
  teamMode: TeamMode;
  bestOf: number;
  finalsBestOf: number | null;
  groupCount: number;
  advancePerGroup: number;
  thirdPlace: boolean;
  roles: string[];
  rules: string;
  prizes: string[];
  entryFee: string;
  accent: string | null;
  bannerAt: string | null;
  registrationOpen: boolean;
  visibility: Visibility;
  started: boolean;
  participants: string[]; // draft: seed order (solo) or the player pool (teams); started: bracket entries
};

const TEAM_SIZES = Array.from({ length: MAX_TEAM_SIZE }, (_, i) => i + 1);

/** Create a tournament, or edit an existing one (`tournament` given). */
export function TournamentForm({ tournament }: { tournament?: Existing }) {
  const router = useRouter();
  const editing = !!tournament;
  const locked = tournament?.started ?? false; // started: format and player count are fixed

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [players, setPlayers] = useState(tournament?.participants.join("\n") ?? "");
  const [renames, setRenames] = useState(tournament?.participants ?? []);
  const [teamSize, setTeamSize] = useState(tournament?.teamSize ?? 1);
  const [teamMode, setTeamMode] = useState<TeamMode>(tournament?.teamMode ?? "RANDOM");
  const [game, setGame] = useState(tournament?.game ?? "");
  // The preset last applied from the game list (shown as a note with its variants).
  const [preset, setPreset] = useState<GamePreset | null>(null);
  const [bestOf, setBestOf] = useState(tournament?.bestOf ?? 1);
  const [finalsBestOf, setFinalsBestOf] = useState<number | null>(tournament?.finalsBestOf ?? null);
  const [format, setFormat] = useState<Format>(tournament?.format ?? "SINGLE_ELIMINATION");
  const [groupCount, setGroupCount] = useState(tournament?.groupCount ?? 2);
  const [advancePerGroup, setAdvancePerGroup] = useState(tournament?.advancePerGroup ?? 2);
  const [thirdPlace, setThirdPlace] = useState(tournament?.thirdPlace ?? false);
  const [roles, setRoles] = useState((tournament?.roles ?? []).join(", "));
  const roleList = roles.split(",").map((r) => r.trim()).filter(Boolean);
  const [rules, setRules] = useState(tournament?.rules ?? "");
  const [entryFee, setEntryFee] = useState(tournament?.entryFee ?? "");
  const [accent, setAccent] = useState<string | null>(tournament?.accent ?? null);
  const [prizes, setPrizes] = useState<string[]>(() => {
    const p = [...(tournament?.prizes ?? [])];
    while (p.length < 3) p.push("");
    return p;
  });
  const [registrationOpen, setRegistrationOpen] = useState(tournament?.registrationOpen ?? false);
  const [visibility, setVisibility] = useState<Visibility>(tournament?.visibility ?? "PUBLIC");
  const isPrivate = visibility === "PRIVATE";
  const signups = registrationOpen && !isPrivate; // private tournaments have no sign-up link
  const teams = teamSize > 1;
  const squads = teams && teamMode === "SQUADS";
  const count = locked ? renames.length : parse(players).length;
  const renamesValid = renames.every((r) => r.trim().length > 0);
  const enough = locked || signups || count >= minEntries(teamSize, teamMode);
  const listError = !locked && count > 0 ? entriesError(parse(players), teamSize, teamMode) : null;
  // Bracket entries so far: players, squads, or the teams the pool would make.
  const entryCount = teams && !squads ? teamCount(count, teamSize) : count;
  const groupHint = format === "GROUPS" && entryCount >= 2 ? groupsError(entryCount, groupCount, advancePerGroup) : null;

  /** Picking a known game fills in its usual setup (everything stays editable). */
  function chooseGame(value: string) {
    setGame(value);
    const g = findGame(value);
    if (!g || g.name === preset?.name) return;
    setPreset(g);
    setBestOf(g.bestOf);
    setFinalsBestOf(g.finalsBestOf);
    setRoles((g.roles ?? []).join(", "));
    if (!locked) {
      setTeamSize(g.teamSize);
      setTeamMode(g.teamMode);
    }
  }
  const tooMany = !locked && count > MAX_ENTRIES;

  function shuffle() {
    const list = parse(players);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    setPlayers(list.join("\n"));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const list = locked ? renames.map((r) => r.trim()) : parse(players);
    const original = tournament?.participants ?? [];
    const listChanged = !editing || list.length !== original.length || list.some((p, i) => p !== original[i]);
    const body = {
      name: form.get("name"),
      game: editing ? game.trim() : game.trim() || undefined,
      ...(!locked && { format, teamSize, teamMode, groupCount, advancePerGroup, thirdPlace }),
      bestOf,
      finalsBestOf,
      roles: teamSize > 1 ? roleList : [],
      rules: rules.trim(),
      prizes: prizes.map((p) => p.trim()),
      entryFee: entryFee.trim(),
      accent,
      registrationOpen: signups,
      visibility,
      // Only send the list when it was edited, along with the list it was edited from, so the
      // server can refuse instead of silently dropping anyone who signed up in the meantime.
      ...(listChanged && { participants: list }),
      ...(editing && listChanged && { previousParticipants: original }),
    };

    const res = await fetch(editing ? `/api/tournaments/${tournament.id}` : "/api/tournaments", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong");
      setSubmitting(false);
      return;
    }

    const id = editing ? tournament.id : (await res.json()).id;
    router.push(`/tournaments/${id}`);
    router.refresh();
  }

  const countSummary = (
    <span aria-live="polite">
      <span className="font-medium text-ink">
        {count} {squads ? (count === 1 ? "squad" : "squads") : count === 1 ? "player" : "players"}
      </span>
      {teams && !squads && teamCount(count, teamSize) >= 2 && ` → ${teamCount(count, teamSize)} teams`}
      {!tooMany && !enough && ` · need at least ${minEntries(teamSize, teamMode)}, or let ${squads ? "teams" : "players"} sign up`}
      {signups && count === 0 && ` · ${squads ? "teams" : "players"} will add themselves with the link`}
    </span>
  );

  return (
    <Card padding="lg">
      <form onSubmit={onSubmit} className="space-y-10">
        <Step n={1} title="The basics">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Name">
              <Input name="name" required maxLength={100} defaultValue={tournament?.name} placeholder="Friday Night Smash" />
            </Field>
            <Field
              label="Game or sport"
              optional
              hint={
                preset && findGame(game)?.name === preset.name ? (
                  <span className="block">
                    Set up for {preset.name}: <span className="font-medium text-ink">{presetSummary(preset)}</span>. Change anything below.
                    {preset.variants && !locked && (
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {[{ label: `${preset.teamSize === 1 ? "1v1" : `${preset.teamSize}v${preset.teamSize}`}`, teamSize: preset.teamSize }, ...preset.variants].map((v) => (
                          <button
                            key={v.label}
                            type="button"
                            onClick={() => setTeamSize(v.teamSize)}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                              teamSize === v.teamSize ? "bg-ink text-on-ink" : "bg-surface-sunken text-muted hover:text-ink"
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </span>
                    )}
                  </span>
                ) : (
                  "Pick from the list to fill in the usual team size and match length, or type any game."
                )
              }
            >
              <Input
                name="game"
                list="game-presets"
                maxLength={100}
                value={game}
                onChange={(e) => chooseGame(e.target.value)}
                placeholder="MLBB, Basketball, Chess…"
                autoComplete="off"
              />
            </Field>
            <datalist id="game-presets">
              {GAMES.map((g) => (
                <option key={g.name} value={g.name} />
              ))}
            </datalist>
          </div>
        </Step>

        <Step n={2} title="Format">
          <fieldset disabled={locked}>
            <legend className="sr-only">Format</legend>
            {locked && <p className="mb-3 text-xs text-subtle">Reset the tournament to draft to change the format.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {FORMATS.map((f) => (
                <label key={f.value} className={choiceCard}>
                  <input
                    type="radio"
                    name="format"
                    value={f.value}
                    checked={format === f.value}
                    onChange={() => setFormat(f.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="absolute right-4 top-4 h-4 w-4 rounded-full border border-line-hover bg-surface peer-checked:border-[5px] peer-checked:border-accent-strong"
                  />
                  <span className="block pr-6 text-sm font-semibold text-ink">{f.label}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{f.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {(format === "GROUPS" || format === "SINGLE_ELIMINATION") && (
            <fieldset disabled={locked} className="mt-5 space-y-5">
              <legend className="sr-only">Format settings</legend>
              {format === "GROUPS" && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Groups" hint="Entries are spread over the groups by seed, so groups are balanced.">
                    <Select value={groupCount} onChange={(e) => setGroupCount(Number(e.target.value))}>
                      {GROUP_COUNTS.map((n) => (
                        <option key={n} value={n}>
                          {n} groups (A–{"ABCDEFGH"[n - 1]})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Go through to the playoffs"
                    hint={groupHint ?? `${groupCount * advancePerGroup} reach the playoffs.`}
                  >
                    <Select value={advancePerGroup} onChange={(e) => setAdvancePerGroup(Number(e.target.value))}>
                      {ADVANCE_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n === 1 ? "Group winners" : `Top ${n} of each group`}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              )}
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-hover has-[:checked]:border-accent-strong">
                <input type="checkbox" checked={thirdPlace} onChange={(e) => setThirdPlace(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--c-accent-strong)]" />
                <span>
                  <span className="block text-sm font-semibold text-ink">Third-place match</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    The two semifinal losers play for third. Needs at least 4 in the {format === "GROUPS" ? "playoffs" : "bracket"}.
                  </span>
                </span>
              </label>
            </fieldset>
          )}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Match length" hint={
                bestOf > 1
                  ? `Each match is a series: first to ${Math.floor(bestOf / 2) + 1} game wins. You'll tap the series result, e.g. 2–1.`
                  : "One game per match. You'll tap the winner, and can add the final score if you like."
              }>
              <Select value={bestOf} onChange={(e) => setBestOf(Number(e.target.value))}>
                {BEST_OF_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {bestOfLabel(n)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Final" hint="Elimination brackets and playoffs only.">
              <Select value={finalsBestOf ?? 0} onChange={(e) => setFinalsBestOf(Number(e.target.value) || null)}>
                <option value={0}>Same as other matches</option>
                {BEST_OF_OPTIONS.filter((n) => n > 1).map((n) => (
                  <option key={n} value={n}>
                    {bestOfLabel(n)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Step>

        <Step n={3} title={teams ? "Players and teams" : "Players"}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Players per team"
              hint={
                !teams
                  ? "Each player is their own entry in the bracket."
                  : squads
                    ? `Teams sign up together with ${teamSize} players (plus up to ${MAX_SUBS} subs).`
                    : "Players sign up on their own. You mix them into random teams before starting."
              }
            >
              <Select value={teamSize} disabled={locked} onChange={(e) => setTeamSize(Number(e.target.value))}>
                {TEAM_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "Solo (1v1)" : `${n} per team (${n}v${n})`}
                  </option>
                ))}
              </Select>
            </Field>
            <label className={`${choiceCard} flex items-start gap-3 self-start`}>
              <input
                type="checkbox"
                checked={signups}
                disabled={locked || isPrivate}
                onChange={(e) => setRegistrationOpen(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent-strong"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">Let players sign up with a link</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">
                  {isPrivate
                    ? "Not available for private tournaments. Choose unlisted to share a link."
                    : "Anyone with the link can add their name until you start. No account needed."}
                </span>
              </span>
            </label>
          </div>

          {teams && (
            <fieldset disabled={locked}>
              <legend className="mb-2 text-sm font-medium text-ink">How teams are formed</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { value: "SQUADS", label: "Squads", description: "Teams sign up together: a team name and its players. Best for esports and leagues." },
                    { value: "RANDOM", label: "Random teams", description: "Players sign up alone and you mix them into random teams. Great for pick-up games." },
                  ] as const
                ).map((m) => (
                  <label key={m.value} className={choiceCard}>
                    <input type="radio" name="teamMode" value={m.value} checked={teamMode === m.value} onChange={() => setTeamMode(m.value)} className="peer sr-only" />
                    <span
                      aria-hidden
                      className="absolute right-4 top-4 h-4 w-4 rounded-full border border-line-hover bg-surface peer-checked:border-[5px] peer-checked:border-accent-strong"
                    />
                    <span className="block pr-6 text-sm font-semibold text-ink">{m.label}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted">{m.description}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {teams && (
            <Field
              label="Player roles"
              optional
              hint={
                roleList.length
                  ? squads
                    ? `Players pick one when they sign up: ${roleList.join(" · ")}. Separate roles with commas.`
                    : `Players pick one when they sign up (${roleList.join(" · ")}), and Mix teams gives every team a fair spread of roles. Separate roles with commas.`
                  : "Positions players can pick when they sign up, separated by commas. Leave empty for no roles."
              }
              error={roleList.length > 12 ? "At most 12 roles" : roleList.find((r) => r.length > 20) ? "Roles can be up to 20 characters" : undefined}
            >
              <Input value={roles} onChange={(e) => setRoles(e.target.value)} maxLength={300} placeholder="e.g. Gold lane, EXP lane, Mid lane, Jungler, Roamer" />
            </Field>
          )}

          {locked ? (
            <div>
              <p className="text-sm font-medium text-ink">{teams ? "Team names" : "Player names"}</p>
              <p className="mt-1 text-xs text-subtle">
                Fix spelling here. To add, remove or reorder players, reset the tournament to draft.
              </p>
              <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                {renames.map((r, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span aria-hidden className="w-6 text-right text-xs tabular-nums text-subtle">
                      {i + 1}
                    </span>
                    <Input
                      value={r}
                      maxLength={60}
                      aria-label={`${teams ? "Team" : "Player"} ${i + 1}`}
                      aria-invalid={r.trim() ? undefined : true}
                      onChange={(e) => setRenames(renames.map((x, j) => (j === i ? e.target.value : x)))}
                      compact
                    />
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <Field
              label={
                squads ? (
                  <>
                    Squads{" "}
                    <span className="font-normal text-subtle">
                      (one per line: <span className="font-mono">{roleList.length ? "Team name: Player (Role), Player, …" : "Team name: Player, Player, …"}</span>
                      {signups ? ", optional" : ""})
                    </span>
                  </>
                ) : (
                  <>
                    Players{" "}
                    <span className="font-normal text-subtle">
                      (one per line{teams ? (roleList.length ? <>, add a role like <span className="font-mono">Ana (Jungler)</span></> : "") : ", best seed first"}
                      {signups ? ", optional" : ""})
                    </span>
                  </>
                )
              }
              action={
                !teams && (
                  <Button variant="ghost" size="sm" onClick={shuffle} disabled={count < 2} className="-mb-1">
                    Shuffle seeds
                  </Button>
                )
              }
              hint={countSummary}
              error={tooMany ? `That is more than the maximum of ${MAX_ENTRIES} entries.` : (listError ?? undefined)}
            >
              <Textarea
                value={players}
                onChange={(e) => setPlayers(e.target.value)}
                required={!signups}
                rows={8}
                className="font-mono text-sm"
                placeholder={
                  squads
                    ? Array.from({ length: 2 }, (_, t) => `${["Night Owls", "Red Falcons"][t]}: ${Array.from({ length: teamSize }, (_, i) => ["Ana", "Ben", "Cy", "Dee", "Eli", "Fay", "Gus", "Hal", "Ivy", "Jo", "Kai"][(i + t * 5) % 11]).join(", ")}`).join("\n")
                    : "Aurora\nEmber\nNimbus\nVortex"
                }
              />
            </Field>
          )}
        </Step>

        <Step n={4} title="Rules and prizes">
          <p className="-mt-2 text-sm text-muted">Optional. Shown on the tournament page, and the fee and prizes also on the sign-up page.</p>
          <Field label="Entry fee" optional hint="Players see this when they sign up. On the tournament page you can tick who has paid.">
            <Input value={entryFee} onChange={(e) => setEntryFee(e.target.value)} maxLength={FEE_MAX} placeholder="e.g. ₱200 per team, pay at the desk" />
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">
              Prizes <span className="font-normal text-subtle">(optional)</span>
            </legend>
            <ol className="space-y-2">
              {prizes.map((p, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-muted">{placeLabel(i + 1)}</span>
                  <Input
                    value={p}
                    onChange={(e) => setPrizes(prizes.map((x, j) => (j === i ? e.target.value : x)))}
                    maxLength={PRIZE_MAX}
                    placeholder={["e.g. ₱3,000 + trophy", "e.g. ₱1,000", "e.g. Medals"][i] ?? "Prize"}
                    aria-label={`Prize for ${placeLabel(i + 1)} place`}
                  />
                </li>
              ))}
            </ol>
            {prizes.length < MAX_PRIZES && (
              <button type="button" onClick={() => setPrizes([...prizes, ""])} className="mt-2 text-sm font-medium text-accent-ink hover:underline">
                + Add a prize for {placeLabel(prizes.length + 1)}
              </button>
            )}
          </fieldset>
          <Field label="Rules" optional hint="Anything players should know: match rules, map or court, schedule, conduct, who to contact." error={rules.length > RULES_MAX ? `Rules can be up to ${RULES_MAX} characters` : undefined}>
            <Textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows={5}
              maxLength={RULES_MAX}
              placeholder={"e.g.\n• Check in 15 minutes before your match\n• Draft pick, no duplicate heroes\n• Disputes: message the organizer"}
            />
          </Field>
        </Step>

        <Step n={5} title="Banner and color">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">
              Color <span className="font-normal text-subtle">(buttons, highlights and the bracket on this tournament&apos;s pages)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {[{ id: null, label: "Laurel", color: "var(--c-accent)" }, ...ACCENTS.map((a) => ({ id: a.id as string | null, label: a.label, color: swatch(a) }))].map((c) => (
                <label key={c.label} className="cursor-pointer">
                  <input type="radio" name="accent" className="peer sr-only" checked={accent === c.id} onChange={() => setAccent(c.id)} />
                  <span className="flex items-center gap-2 rounded-full border border-line py-1.5 pr-3.5 pl-1.5 text-sm font-medium text-ink transition peer-checked:border-ink peer-checked:ring-2 peer-checked:ring-ink/15 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:border-line-strong">
                    <span aria-hidden className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: c.color }} />
                    {c.label}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">&ldquo;Laurel&rdquo; follows the site&apos;s color, which changes with the seasonal theme.</p>
          </fieldset>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">
              Banner <span className="font-normal text-subtle">(optional)</span>
            </p>
            {editing ? (
              <BannerUpload tournamentId={tournament.id} bannerAt={tournament.bannerAt} />
            ) : (
              <p className="rounded-2xl bg-surface-sunken px-4 py-3 text-sm text-muted">You can add a banner image after creating the tournament, from Edit.</p>
            )}
          </div>
        </Step>

        <Step n={6} title="Who can see it">
          <fieldset>
            <legend className="sr-only">Visibility</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {VISIBILITIES.map((v) => (
                <label key={v.value} className={choiceCard}>
                  <input
                    type="radio"
                    name="visibility"
                    value={v.value}
                    checked={visibility === v.value}
                    onChange={() => setVisibility(v.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="absolute right-4 top-4 h-4 w-4 rounded-full border border-line-hover bg-surface peer-checked:border-[5px] peer-checked:border-accent-strong"
                  />
                  <span className="block pr-6 text-sm font-semibold text-ink">{v.label}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{v.description}</span>
                </label>
              ))}
            </div>
            {isPrivate && registrationOpen && !locked && (
              <p className="mt-3 text-xs text-subtle">Sign-ups will be closed, since private tournaments have no sign-up link.</p>
            )}
          </fieldset>
        </Step>

        {error && <Alert>{error}</Alert>}

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row">
          {editing && (
            <Button variant="secondary" size="lg" onClick={() => router.push(`/tournaments/${tournament.id}`)} className="sm:w-40">
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={submitting || !enough || tooMany || listError !== null || (locked && !renamesValid)}
            className="flex-1"
          >
            {submitting && <Spinner />}
            {submitting ? "Saving…" : editing ? "Save changes" : "Create tournament"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Numbered group of fields. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="space-y-4">
      <h2 id={`step-${n}`} className="flex items-center gap-3 text-base font-semibold text-ink">
        <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-semibold text-on-ink">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
