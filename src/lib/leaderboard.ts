import { computePlacements } from "./placements";
import type { ProfileTournament } from "./profile";

export type LeaderRow = { name: string; events: number; titles: number; podiums: number; wins: number; losses: number; mvps: number };
export const LEADER_SORTS = ["titles", "wins", "mvps"] as const;
export type LeaderSort = (typeof LEADER_SORTS)[number];

/**
 * Everyone who played in these tournaments, by name (ignoring case), with titles, podiums, match
 * wins and losses, and MVPs. Team results count for every player on the team.
 */
export function buildLeaderboard(tournaments: ProfileTournament[], sort: LeaderSort = "titles"): LeaderRow[] {
  const rows = new Map<string, LeaderRow & { seen: number }>();
  const row = (name: string, at: number) => {
    const key = name.trim().toLowerCase();
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { name: name.trim(), events: 0, titles: 0, podiums: 0, wins: 0, losses: 0, mvps: 0, seen: at }));
    if (at > r.seen) Object.assign(r, { name: name.trim(), seen: at }); // the latest spelling
    return r;
  };

  for (const t of tournaments) {
    const at = t.createdAt.getTime();
    const team = t.teamSize > 1;
    const players = (p: ProfileTournament["participants"][number]) => (team ? p.members : [p.name]).filter((n) => n.trim());
    const places = new Map<string, number>();
    if (t.status === "COMPLETED") {
      for (const p of computePlacements(t.format, t.participants.map((x) => x.id), t.matches)) for (const id of p.participantIds) places.set(id, p.from);
    }
    for (const p of t.participants) {
      const played = t.matches.filter((m) => m.status === "COMPLETED" && !m.bye && (m.participant1Id === p.id || m.participant2Id === p.id));
      const wins = played.filter((m) => m.winnerId === p.id).length;
      const losses = played.filter((m) => m.winnerId && m.winnerId !== p.id).length;
      const place = places.get(p.id);
      // A name listed twice on one team (it happens) still counts once.
      for (const name of new Set(players(p).map((n) => n.trim().toLowerCase()))) {
        const r = row(players(p).find((n) => n.trim().toLowerCase() === name)!, at);
        r.events++;
        r.wins += wins;
        r.losses += losses;
        if (place === 1) r.titles++;
        if (place !== undefined && place <= 3) r.podiums++;
      }
    }
    if (team) for (const m of t.matches) if (m.status === "COMPLETED" && m.mvp) row(m.mvp, at).mvps++;
  }

  const order: Record<LeaderSort, (r: LeaderRow) => number[]> = {
    titles: (r) => [r.titles, r.podiums, r.wins, r.mvps],
    wins: (r) => [r.wins, -r.losses, r.titles, r.mvps],
    mvps: (r) => [r.mvps, r.titles, r.wins],
  };
  const key = order[sort];
  return [...rows.values()]
    .filter((r) => r.events > 0)
    .map(({ seen: _seen, ...r }) => r)
    .sort((a, b) => {
      const ka = key(a);
      const kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
      return a.name.localeCompare(b.name);
    });
}

/** `%` and `_` are wildcards in LIKE; escape them so a search for "50%" finds "50%". */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
