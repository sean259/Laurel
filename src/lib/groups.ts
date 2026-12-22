import { generateRoundRobin, generateSingleElimination } from "./bracket";
import type { EngineMatch } from "./engine";
import { computeStandings, type Standing } from "./standings";

/**
 * Groups, then playoffs: entries are spread over groups by seed, each group plays a round robin,
 * and the top few of every group go through to a single-elimination playoff, drawn when the last
 * group match is played. Group matches use bracket GROUP (with Match.group); playoffs use WINNERS.
 */

export const GROUP_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;
export const ADVANCE_OPTIONS = [1, 2, 3, 4] as const;

export const groupName = (g: number) => `Group ${"ABCDEFGH"[g] ?? g + 1}`;

/** Snake seeding: seeds 1..g go to groups A..; the next row runs back, so groups are balanced. */
export function assignGroups(participantIds: string[], groupCount: number): string[][] {
  const groups = Array.from({ length: groupCount }, () => [] as string[]);
  participantIds.forEach((id, i) => {
    const row = Math.floor(i / groupCount);
    const col = i % groupCount;
    groups[row % 2 === 0 ? col : groupCount - 1 - col].push(id);
  });
  return groups;
}

/** Why these settings can't start with this many entries, or null if they can. */
export function groupsError(entries: number, groupCount: number, advance: number): string | null {
  if (entries < groupCount * 2) {
    return `Each group needs at least 2. With ${entries}, use at most ${Math.max(1, Math.floor(entries / 2))} groups.`;
  }
  const smallest = Math.floor(entries / groupCount);
  if (advance >= smallest) {
    return `The smallest group has ${smallest}, so at most ${smallest - 1} can go through from each. Use fewer groups or let fewer through.`;
  }
  return null;
}

/** All group-stage matches. `participantIds` in seed order. */
export function generateGroupStage(participantIds: string[], groupCount: number): EngineMatch[] {
  const matches: EngineMatch[] = [];
  const nextPosition = new Map<number, number>(); // positions are unique per round across groups
  assignGroups(participantIds, groupCount).forEach((members, g) => {
    for (const m of generateRoundRobin(members)) {
      const position = nextPosition.get(m.round) ?? 0;
      nextPosition.set(m.round, position + 1);
      matches.push({ ...m, bracket: "GROUP", group: g, position });
    }
  });
  return matches;
}

type MatchLike = Parameters<typeof computeStandings>[1][number] & { group: number | null };

/** Each group's table, in group order. Members come from the group's matches, kept in seed order. */
export function groupTables(participantIds: string[], matches: MatchLike[]): { group: number; standings: Standing[] }[] {
  const groupMatches = matches.filter((m) => m.bracket === "GROUP" && m.group !== null);
  const groups = [...new Set(groupMatches.map((m) => m.group!))].sort((a, b) => a - b);
  return groups.map((g) => {
    const ms = groupMatches.filter((m) => m.group === g);
    const inGroup = new Set(ms.flatMap((m) => [m.participant1Id, m.participant2Id]));
    const members = participantIds.filter((id) => inGroup.has(id));
    return { group: g, standings: computeStandings(members, ms, "ROUND_ROBIN") };
  });
}

/**
 * Playoff seeds: every group winner first (Group A, B, ...), then every runner-up, and so on.
 * With the standard seed order that pairs group winners with other groups' lower finishers.
 */
export function playoffSeeds(participantIds: string[], matches: MatchLike[], advance: number): string[] {
  const tables = groupTables(participantIds, matches);
  const seeds: string[] = [];
  for (let place = 0; place < advance; place++) {
    for (const t of tables) {
      const s = t.standings[place];
      if (s) seeds.push(s.participantId);
    }
  }
  return seeds;
}

export function generatePlayoffs(participantIds: string[], matches: MatchLike[], advance: number, thirdPlace: boolean): EngineMatch[] {
  return generateSingleElimination(playoffSeeds(participantIds, matches, advance), { thirdPlace });
}
