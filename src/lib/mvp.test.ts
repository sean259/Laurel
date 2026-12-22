import { describe, expect, it } from "vitest";
import { finalsMvp, mvpLine, mvpTable } from "./mvp";

const m = (mvp: string | null, extra: Partial<{ bracket: string; round: number; nextMatchId: string | null }> = {}) => ({
  mvp,
  status: "COMPLETED",
  bracket: "WINNERS",
  round: 1,
  nextMatchId: "next",
  ...extra,
});
const teams = [
  { name: "Owls", members: ["Ana", "Ben"] },
  { name: "Hawks", members: ["Cy"] },
];

describe("MVPs", () => {
  it("counts per player with their team, most first", () => {
    expect(mvpTable([m("Ana"), m("Cy"), m("Ana"), m(null)], teams)).toEqual([
      { name: "Ana", team: "Owls", count: 2 },
      { name: "Cy", team: "Hawks", count: 1 },
    ]);
  });
  it("finals MVP from the final, or the last grand final", () => {
    expect(finalsMvp([m("Ana"), m("Cy", { round: 2, nextMatchId: null })])).toBe("Cy");
    expect(finalsMvp([m("Ana", { bracket: "GRAND_FINAL", round: 1 }), m("Ben", { bracket: "GRAND_FINAL", round: 2 })])).toBe("Ben");
  });
  it("picture line prefers the finals MVP, then a clear leader", () => {
    expect(mvpLine([m("Ana"), m("Ana"), m("Cy", { nextMatchId: null })], teams)).toBe("Finals MVP: Cy");
    expect(mvpLine([m("Ana"), m("Ana"), m("Cy")], teams)).toBe("Most MVPs: Ana (2)");
    expect(mvpLine([m("Ana"), m("Cy")], teams)).toBeNull();
  });
});
