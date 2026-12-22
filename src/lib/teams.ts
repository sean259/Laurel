/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** How many teams a pool of `players` makes at `teamSize` per team. */
export const teamCount = (players: number, teamSize: number) => Math.floor(players / teamSize);

/**
 * Shuffle players into random teams of `teamSize`. When the numbers don't divide evenly,
 * the leftover players are spread one each over the teams, so no one is left out
 * (e.g. 7 players in teams of 2 → 3 teams: 3, 2, 2).
 */
export function mixTeams<T>(players: readonly T[], teamSize: number, random: () => number = Math.random): T[][] {
  const count = teamCount(players.length, teamSize);
  if (count < 2) throw new Error(`Need at least ${teamSize * 2} players to make 2 teams`);
  const pool = shuffle(players, random);
  const teams: T[][] = Array.from({ length: count }, () => []);
  pool.forEach((p, i) => teams[i % count].push(p));
  return shuffle(teams, random); // so the bigger teams don't always get the top seeds
}

/**
 * Like mixTeams, but spreads each role evenly over the teams: with 2 teams and 2 Junglers, each
 * team gets one. Players with no role (or one the tournament doesn't list) are flexible and fill
 * the gaps, going first to the teams missing the most roles. Team sizes are the same as mixTeams.
 * Each team's players come back in role order (as listed in `roles`), flexible players last.
 */
export function mixTeamsByRole<P extends { role: string | null }>(players: readonly P[], roles: readonly string[], teamSize: number, random: () => number = Math.random): P[][] {
  const count = teamCount(players.length, teamSize);
  if (count < 2) throw new Error(`Need at least ${teamSize * 2} players to make 2 teams`);
  const roleIndex = new Map(roles.map((r, i) => [r.toLowerCase(), i]));
  const roleOf = (p: P) => (p.role ? (roleIndex.get(p.role.toLowerCase()) ?? -1) : -1);

  // The leftover players (when numbers don't divide evenly) make some teams one bigger.
  const extra = players.length - count * teamSize;
  const capacity = Array.from({ length: count }, (_, i) => teamSize + (i < extra ? 1 : 0));
  const teams: P[][] = Array.from({ length: count }, () => []);
  const has = Array.from({ length: count }, () => new Array<number>(roles.length).fill(0));
  const open = () => teams.map((_, i) => i).filter((i) => teams[i].length < capacity[i]);
  // Ties are broken randomly so the same people don't always end up together.
  const pick = (candidates: number[], score: (i: number) => number) => {
    const best = Math.min(...candidates.map(score));
    const tied = candidates.filter((i) => score(i) === best);
    return tied[Math.floor(random() * tied.length)];
  };

  const pool = shuffle(players, random);
  const withRole = pool.filter((p) => roleOf(p) >= 0);
  const flexible = pool.filter((p) => roleOf(p) < 0);
  // Scarcest roles first, so they're spread before teams fill up.
  const byScarcity = [...withRole].sort((a, b) => withRole.filter((p) => roleOf(p) === roleOf(a)).length - withRole.filter((p) => roleOf(p) === roleOf(b)).length);
  for (const p of byScarcity) {
    const r = roleOf(p);
    const i = pick(open(), (t) => has[t][r] * 1000 + teams[t].length);
    teams[i].push(p);
    has[i][r]++;
  }
  for (const p of flexible) {
    const missing = (t: number) => has[t].filter((n) => n === 0).length;
    const i = pick(open(), (t) => -missing(t) * 1000 + teams[t].length);
    teams[i].push(p);
  }
  const order = (p: P) => (roleOf(p) < 0 ? roles.length : roleOf(p));
  return shuffle(
    teams.map((t) => [...t].sort((a, b) => order(a) - order(b))),
    random,
  );
}

/**
 * Names for `count` freshly mixed teams: keep the previous names in seed order (so names the
 * organizer chose survive a re-mix), and call any extra teams "Team N", skipping names in use.
 */
export function teamNames(previous: readonly string[], count: number): string[] {
  const names = previous.slice(0, count);
  const used = new Set(names.map((n) => n.toLowerCase()));
  let n = names.length;
  while (names.length < count) {
    n++;
    const name = `Team ${n}`;
    if (used.has(name.toLowerCase())) continue;
    used.add(name.toLowerCase());
    names.push(name);
  }
  return names;
}
