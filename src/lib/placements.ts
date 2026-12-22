import type { EngineMatch, Format } from "./engine";
import { groupTables } from "./groups";
import { computeStandings } from "./standings";

/** One finishing place: "1st", or a shared range like "5th–8th" for everyone out in the same round. */
export type Placement = { from: number; to: number; label: string; participantIds: string[] };

type MatchLike = Pick<
  EngineMatch,
  "participant1Id" | "participant2Id" | "score1" | "score2" | "winnerId" | "status" | "bye" | "bracket" | "round" | "nextMatchId" | "group"
>;

const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
};
const loserOf = (m: MatchLike) => (m.winnerId ? ([m.participant1Id, m.participant2Id].find((p) => p && p !== m.winnerId) ?? null) : null);

/** Turns ordered groups of participants (best first; a group shares its place) into placements. */
function toPlacements(groups: string[][]): Placement[] {
  const out: Placement[] = [];
  let next = 1;
  for (const ids of groups) {
    if (ids.length === 0) continue;
    const from = next;
    const to = next + ids.length - 1;
    out.push({ from, to, label: from === to ? ordinal(from) : `${ordinal(from)}–${ordinal(to)}`, participantIds: ids });
    next = to + 1;
  }
  return out;
}

/**
 * Elimination finish order: champion, final loser, then everyone knocked out in the same round
 * shares a place, latest round first (a third-place match splits the semifinal losers).
 */
function eliminationGroups(matches: MatchLike[], double: boolean): string[][] {
  const played = matches.filter((m) => m.status === "COMPLETED" && !m.bye);
  const groups: string[][] = [];
  if (double) {
    const finals = played.filter((m) => m.bracket === "GRAND_FINAL").sort((a, b) => b.round - a.round);
    const last = finals[0];
    if (!last) return [];
    groups.push([last.winnerId!], [loserOf(last)!]);
    // Knocked out = lost in the losers bracket (or lost the only winners match, with 2 players).
    const out = new Map<number, string[]>();
    for (const m of played.filter((x) => x.bracket === "LOSERS")) out.set(m.round, [...(out.get(m.round) ?? []), loserOf(m)!]);
    for (const r of [...out.keys()].sort((a, b) => b - a)) groups.push(out.get(r)!);
    return groups;
  }
  const winners = played.filter((m) => m.bracket === "WINNERS");
  const final = winners.find((m) => !m.nextMatchId);
  if (!final) return [];
  groups.push([final.winnerId!], [loserOf(final)!]);
  const third = played.find((m) => m.bracket === "THIRD_PLACE");
  const byRound = new Map<number, string[]>();
  for (const m of winners) if (m !== final) byRound.set(m.round, [...(byRound.get(m.round) ?? []), loserOf(m)!]);
  for (const r of [...byRound.keys()].sort((a, b) => b - a)) {
    const ids = byRound.get(r)!;
    if (third && r === final.round - 1) groups.push([third.winnerId!], [loserOf(third)!]);
    else groups.push(ids);
  }
  return groups;
}

/**
 * Every entry's finishing place once the tournament is complete; empty before that.
 * Round robin and Swiss follow the standings. Groups: the playoffs decide the top places, then
 * everyone else by how they finished in their group (all group thirds share a place, and so on).
 */
export function computePlacements(format: Format, participantIds: string[], matches: MatchLike[]): Placement[] {
  if (matches.length === 0 || matches.some((m) => m.status !== "COMPLETED")) return [];
  switch (format) {
    case "SINGLE_ELIMINATION":
      return toPlacements(eliminationGroups(matches, false));
    case "DOUBLE_ELIMINATION":
      return toPlacements(eliminationGroups(matches, true));
    case "GROUPS": {
      const top = eliminationGroups(
        matches.filter((m) => m.bracket !== "GROUP"),
        false,
      );
      const placed = new Set(top.flat());
      const rest: string[][] = [];
      const tables = groupTables(participantIds, matches);
      const depth = Math.max(0, ...tables.map((t) => t.standings.length));
      for (let i = 0; i < depth; i++) {
        const ids = tables.map((t) => t.standings[i]?.participantId).filter((id): id is string => !!id && !placed.has(id));
        if (ids.length) rest.push(ids);
      }
      return toPlacements([...top, ...rest]);
    }
    default:
      return toPlacements(computeStandings(participantIds, matches, format).map((s) => [s.participantId]));
  }
}
