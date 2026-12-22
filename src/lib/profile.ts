import type { Prisma } from "@prisma/client";
import type { Format } from "./engine";
import { computePlacements } from "./placements";

/**
 * Player profiles. Players have no accounts, so a profile is everyone entered under the same name
 * (ignoring case): as a solo entry, or as a member of a team.
 */
export const playerHref = (name: string) => `/players/${encodeURIComponent(name.trim())}`;
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Entry = { id: string; name: string; members: string[]; seed: number | null };
export type ProfileTournament = {
  id: string;
  name: string;
  game: string | null;
  format: Format;
  status: "DRAFT" | "IN_PROGRESS" | "COMPLETED";
  teamSize: number;
  createdAt: Date;
  participants: Entry[];
  matches: (Parameters<typeof computePlacements>[2][number] & { mvp: string | null })[];
};

export type ProfileRow = {
  id: string;
  name: string;
  game: string | null;
  status: ProfileTournament["status"];
  date: Date;
  /** Team games: the team they played for. */
  team: string | null;
  /** Finished tournaments: 1 for the winner; null if unknown. */
  place: number | null;
  placeLabel: string | null;
  wins: number;
  losses: number;
  draws: number;
  mvps: number;
};

export type Profile = {
  /** The name as most recently written. */
  name: string;
  rows: ProfileRow[];
  totals: { events: number; finished: number; titles: number; podiums: number; wins: number; losses: number; draws: number; mvps: number; finalsMvps: number };
  /** Games played most, most first. */
  games: { game: string; events: number }[];
};

export function buildProfile(name: string, tournaments: ProfileTournament[]): Profile | null {
  const rows: ProfileRow[] = [];
  let shownName: string | null = null;
  let finalsMvps = 0;
  const sorted = [...tournaments].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  for (const t of sorted) {
    const team = t.teamSize > 1;
    const entry = t.participants.find((p) => (team ? p.members.some((m) => sameName(m, name)) : sameName(p.name, name)));
    if (!entry) continue;
    shownName ??= team ? entry.members.find((m) => sameName(m, name))! : entry.name;

    const played = t.matches.filter((m) => m.status === "COMPLETED" && !m.bye && (m.participant1Id === entry.id || m.participant2Id === entry.id));
    const wins = played.filter((m) => m.winnerId === entry.id).length;
    const losses = played.filter((m) => m.winnerId && m.winnerId !== entry.id).length;
    let place: number | null = null;
    let placeLabel: string | null = null;
    if (t.status === "COMPLETED") {
      const placements = computePlacements(t.format, t.participants.map((p) => p.id), t.matches);
      const mine = placements.find((p) => p.participantIds.includes(entry.id));
      if (mine) {
        place = mine.from;
        placeLabel = mine.label;
      }
    }
    const mvps = team ? t.matches.filter((m) => m.status === "COMPLETED" && m.mvp && sameName(m.mvp, name)).length : 0;
    if (team && t.status === "COMPLETED") {
      const final = t.matches.filter((m) => m.bracket === "GRAND_FINAL" && m.status === "COMPLETED").sort((a, b) => b.round - a.round)[0] ?? t.matches.find((m) => m.bracket === "WINNERS" && !m.nextMatchId && m.status === "COMPLETED");
      if (final?.mvp && sameName(final.mvp, name)) finalsMvps++;
    }
    rows.push({ id: t.id, name: t.name, game: t.game, status: t.status, date: t.createdAt, team: team ? entry.name : null, place, placeLabel, wins, losses, draws: played.length - wins - losses, mvps });
  }
  if (!shownName) return null;

  const finished = rows.filter((r) => r.status === "COMPLETED");
  const gameCounts = new Map<string, number>();
  for (const r of rows) if (r.game) gameCounts.set(r.game, (gameCounts.get(r.game) ?? 0) + 1);
  return {
    name: shownName,
    rows,
    totals: {
      events: rows.length,
      finished: finished.length,
      titles: finished.filter((r) => r.place === 1).length,
      podiums: finished.filter((r) => r.place !== null && r.place <= 3).length,
      wins: rows.reduce((n, r) => n + r.wins, 0),
      losses: rows.reduce((n, r) => n + r.losses, 0),
      draws: rows.reduce((n, r) => n + r.draws, 0),
      mvps: rows.reduce((n, r) => n + r.mvps, 0),
      finalsMvps,
    },
    games: [...gameCounts.entries()].map(([game, events]) => ({ game, events })).sort((a, b) => b.events - a.events || a.game.localeCompare(b.game)),
  };
}

/** What profiles and the leaderboard load for each tournament. */
export const PROFILE_SELECT = {
  id: true,
  name: true,
  game: true,
  format: true,
  status: true,
  teamSize: true,
  createdAt: true,
  participants: { select: { id: true, name: true, members: true, seed: true } },
  matches: {
    select: { participant1Id: true, participant2Id: true, score1: true, score2: true, winnerId: true, status: true, bye: true, bracket: true, round: true, nextMatchId: true, group: true, mvp: true },
  },
} satisfies Prisma.TournamentSelect;
