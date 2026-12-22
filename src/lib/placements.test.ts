import { describe, expect, it } from "vitest";
import type { EngineMatch, Format, FormatOptions } from "./engine";
import { computePlacements } from "./placements";
import { applyChanges, generateInitialMatches, submitScore } from "./report";

const players = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const seedOf = (id: string) => Number(id.slice(1));

/** Lower seed always wins, so finishing order is predictable. */
function playAll(format: Format, n: number, options: FormatOptions = {}) {
  const ids = players(n);
  let ms: EngineMatch[] = generateInitialMatches(format, ids, options);
  for (let guard = 0; guard < 1000; guard++) {
    const m = ms.find((x) => x.status === "READY");
    if (!m) break;
    const p1 = seedOf(m.participant1Id!) < seedOf(m.participant2Id!);
    ms = applyChanges(ms, submitScore({ format, participantIds: ids, matches: ms, matchId: m.id, score1: p1 ? 2 : 1, score2: p1 ? 1 : 2, options }));
  }
  return { ids, ms, places: computePlacements(format, ids, ms) };
}
const summary = (places: ReturnType<typeof computePlacements>) => places.map((p) => `${p.label}:${[...p.participantIds].sort().join(",")}`);

describe("final placements", () => {
  it("single elimination: shared places by the round you went out", () => {
    expect(summary(playAll("SINGLE_ELIMINATION", 8).places)).toEqual(["1st:p1", "2nd:p2", "3rd–4th:p3,p4", "5th–8th:p5,p6,p7,p8"]);
  });

  it("single elimination with a third-place match splits 3rd and 4th", () => {
    expect(summary(playAll("SINGLE_ELIMINATION", 8, { thirdPlace: true }).places)).toEqual(["1st:p1", "2nd:p2", "3rd:p3", "4th:p4", "5th–8th:p5,p6,p7,p8"]);
  });

  it("single elimination with byes places everyone exactly once", () => {
    for (const n of [3, 5, 6, 7, 11, 13]) {
      const { ids, places } = playAll("SINGLE_ELIMINATION", n);
      expect(places.flatMap((p) => p.participantIds).sort()).toEqual([...ids].sort());
      expect(places.at(-1)!.to).toBe(n);
    }
  });

  it("double elimination: champion, grand-final loser, then losers-bracket exits", () => {
    for (const n of [2, 4, 6, 8, 13]) {
      const { ids, places } = playAll("DOUBLE_ELIMINATION", n);
      expect(places[0].participantIds).toEqual(["p1"]);
      expect(places.flatMap((p) => p.participantIds).sort()).toEqual([...ids].sort());
    }
    expect(summary(playAll("DOUBLE_ELIMINATION", 8).places).slice(0, 4)).toEqual(["1st:p1", "2nd:p2", "3rd:p3", "4th:p4"]);
  });

  it("round robin follows the standings", () => {
    expect(summary(playAll("ROUND_ROBIN", 4).places)).toEqual(["1st:p1", "2nd:p2", "3rd:p3", "4th:p4"]);
  });

  it("groups: playoffs first, then the rest by group finish", () => {
    const { ids, places } = playAll("GROUPS", 8, { groupCount: 2, advancePerGroup: 2 });
    expect(summary(places)).toEqual(["1st:p1", "2nd:p2", "3rd–4th:p3,p4", "5th–6th:p5,p6", "7th–8th:p7,p8"]);
    expect(places.flatMap((p) => p.participantIds).sort()).toEqual([...ids].sort());
  });

  it("is empty until the tournament is finished", () => {
    const ids = players(4);
    expect(computePlacements("SINGLE_ELIMINATION", ids, generateInitialMatches("SINGLE_ELIMINATION", ids))).toEqual([]);
  });
});
