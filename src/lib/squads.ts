/**
 * Squad tournaments: whole teams sign up together. In the organizer's list each squad is one line,
 * "Team name: Player, Player, …". A roster has the team size, plus up to MAX_SUBS substitutes.
 * Teams may sign up short-handed (teammates join from the team's invite link, or the organizer
 * adds free agents), but every team needs a full roster before the tournament starts.
 */
export const MAX_SUBS = 2;
const NAME_MAX = 60;

/** A team and its players. `roles` runs alongside `members` ("" or missing = no role). */
export type Squad = { name: string; members: string[]; roles?: string[] };

export const ROLE_MAX = 20;

/** "Night Owls: Ana (Jungler), Ben, Cy (Roamer)" */
export const squadLine = (s: Squad) => `${s.name}: ${s.members.map((m, i) => (s.roles?.[i] ? `${m} (${s.roles[i]})` : m)).join(", ")}`;

export function parseSquadLine(line: string): Squad {
  const i = line.indexOf(":");
  if (i < 0) return { name: line.trim(), members: [], roles: [] };
  const people = line
    .slice(i + 1)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean)
    .map((m) => {
      // "Ana (Jungler)" → Ana, playing Jungler
      const role = m.match(/^(.*?)\s*\(([^()]*)\)$/);
      return role ? { name: role[1].trim(), role: role[2].trim() } : { name: m, role: "" };
    });
  return { name: line.slice(0, i).trim(), members: people.map((p) => p.name), roles: people.map((p) => p.role) };
}

/** Squad from a stored team (memberRoles may be shorter than members for older teams). */
export const squadOf = (p: { name: string; members: string[]; memberRoles?: string[] }): Squad => ({
  name: p.name,
  members: p.members,
  roles: p.members.map((_, i) => p.memberRoles?.[i] ?? ""),
});

/** Roles a team doesn't have anyone for yet. */
export function missingRoles(roles: string[], teamRoles: string[]): string[] {
  const have = new Set(teamRoles.filter(Boolean).map((r) => r.toLowerCase()));
  return roles.filter((r) => !have.has(r.toLowerCase()));
}

/** What's wrong with a squad, or null. */
export function squadError(s: Squad, teamSize: number): string | null {
  if (!s.name) return "Every squad needs a team name";
  if (s.name.length > NAME_MAX) return `Team names can be up to ${NAME_MAX} characters`;
  if (s.members.length === 0) return `${s.name}: add at least one player`;
  if (s.members.length > teamSize + MAX_SUBS) return `${s.name}: at most ${teamSize + MAX_SUBS} players (${MAX_SUBS} subs)`;
  if (s.members.some((m) => m.length > NAME_MAX)) return `${s.name}: player names can be up to ${NAME_MAX} characters`;
  if (s.roles?.some((r) => r.length > ROLE_MAX)) return `${s.name}: roles can be up to ${ROLE_MAX} characters`;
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
  if (dup) return `Two squads are called “${squads[names.indexOf(dup)].name}”`;
  const seen = new Map<string, string>();
  for (const s of squads) {
    for (const m of s.members) {
      const other = seen.get(m.toLowerCase());
      if (other) return `${m} is on two teams (${other} and ${s.name})`;
      seen.set(m.toLowerCase(), s.name);
    }
  }
  return null;
}

/** Teams that still need players before the start, with how many they have. */
export function shortTeams(teams: Squad[], teamSize: number): { name: string; have: number }[] {
  return teams.filter((t) => t.members.length < teamSize).map((t) => ({ name: t.name, have: t.members.length }));
}

/** Free agents: people who signed up on their own and aren't on any team's roster. */
export function freeAgents<P extends { name: string }>(players: P[], teams: Squad[]): P[] {
  const onTeam = new Set(teams.flatMap((t) => t.members.map((m) => m.toLowerCase())));
  return players.filter((p) => !onTeam.has(p.name.toLowerCase()));
}

/**
 * New teams from free agents, in sign-up order: as many full teams as there are players for,
 * named "Free Agents 1", "Free Agents 2", … (skipping names already taken). The rest stay free agents.
 */
export function teamsFromAgents(agents: string[], teamSize: number, takenNames: string[]): { teams: Squad[]; left: string[] } {
  const taken = new Set(takenNames.map((n) => n.toLowerCase()));
  const teams: Squad[] = [];
  let n = 1;
  for (let i = 0; i + teamSize <= agents.length; i += teamSize) {
    while (taken.has(`free agents ${n}`)) n++;
    teams.push({ name: `Free Agents ${n}`, members: agents.slice(i, i + teamSize) });
    taken.add(`free agents ${n}`);
  }
  return { teams, left: agents.slice(teams.length * teamSize) };
}

/**
 * A random-teams player line: "Ana (Jungler)" is Ana playing Jungler, when Jungler is one of the
 * tournament's roles; anything else is just a name.
 */
export function parsePoolLine(line: string, roles: readonly string[]): { name: string; role: string | null } {
  const m = line.trim().match(/^(.*?)\s*\(([^()]*)\)$/);
  const role = m ? roles.find((r) => r.toLowerCase() === m[2].trim().toLowerCase()) : undefined;
  return m && role && m[1].trim() ? { name: m[1].trim(), role } : { name: line.trim(), role: null };
}

/** "Ana (Jungler)", or just "Ana" with no role. */
export const poolLine = (p: { name: string; role: string | null }) => (p.role ? `${p.name} (${p.role})` : p.name);
