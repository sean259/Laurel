/**
 * Squad tournaments: whole teams sign up together. In the organizer's list each squad is one line,
 * "Team name: Player, Player, …". A roster has the team size, plus up to MAX_SUBS substitutes.
 */
export const MAX_SUBS = 2;
const NAME_MAX = 60;

export type Squad = { name: string; members: string[] };

export const squadLine = (s: Squad) => `${s.name}: ${s.members.join(", ")}`;

export function parseSquadLine(line: string): Squad {
  const i = line.indexOf(":");
  if (i < 0) return { name: line.trim(), members: [] };
  return {
    name: line.slice(0, i).trim(),
    members: line
      .slice(i + 1)
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
  };
}

/** What's wrong with a squad, or null. */
export function squadError(s: Squad, teamSize: number): string | null {
  if (!s.name) return "Every squad needs a team name";
  if (s.name.length > NAME_MAX) return `Team names can be up to ${NAME_MAX} characters`;
  if (s.members.length < teamSize) return `${s.name}: add ${teamSize} players (has ${s.members.length})`;
  if (s.members.length > teamSize + MAX_SUBS) return `${s.name}: at most ${teamSize + MAX_SUBS} players (${MAX_SUBS} subs)`;
  if (s.members.some((m) => m.length > NAME_MAX)) return `${s.name}: player names can be up to ${NAME_MAX} characters`;
  const lower = s.members.map((m) => m.toLowerCase());
  if (new Set(lower).size !== lower.length) return `${s.name}: the same player is listed twice`;
  return null;
}

/** Problems across a whole list of squads (each squad, then duplicate team names). */
export function squadsError(squads: Squad[], teamSize: number): string | null {
  for (const s of squads) {
    const e = squadError(s, teamSize);
    if (e) return e;
  }
  const names = squads.map((s) => s.name.toLowerCase());
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  return dup ? `Two squads are called “${squads[names.indexOf(dup)].name}”` : null;
}
