import type { Format } from "./engine";
import { groupName } from "./groups";

type M = { bracket: string; round: number; group: number | null };

/** A match's round as the bracket names it: "Semifinals", "Losers final", "Group A · Round 2"… */
export function roundName(m: M, matches: M[], format: Format): string {
  const last = (bracket: string) => Math.max(0, ...matches.filter((x) => x.bracket === bracket).map((x) => x.round));
  switch (m.bracket) {
    case "GRAND_FINAL":
      return m.round === 1 ? "Grand final" : "Bracket reset";
    case "THIRD_PLACE":
      return "Third-place match";
    case "GROUP":
      return `${groupName(m.group ?? 0)} · Round ${m.round}`;
    case "LOSERS":
      return m.round === last("LOSERS") ? "Losers final" : `Losers round ${m.round}`;
    case "WINNERS": {
      const n = last("WINNERS");
      if (format === "DOUBLE_ELIMINATION") return m.round === n ? "Winners final" : `Winners round ${m.round}`;
      if (format === "SINGLE_ELIMINATION" || format === "GROUPS") {
        const prefix = format === "GROUPS" ? "Playoffs · " : "";
        if (m.round === n) return "Final";
        return prefix + (m.round === n - 1 ? "Semifinals" : m.round === n - 2 ? "Quarterfinals" : `Round ${m.round}`);
      }
      return `Round ${m.round}`;
    }
    default:
      return `Round ${m.round}`;
  }
}
