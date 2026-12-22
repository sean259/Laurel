import { describe, expect, it } from "vitest";
import { roundName } from "./round-name";

const w = (round: number) => ({ bracket: "WINNERS", round, group: null });
describe("roundName", () => {
  it("names knockout rounds from the end", () => {
    const ms = [w(1), w(2), w(3)];
    expect(ms.map((m) => roundName(m, ms, "SINGLE_ELIMINATION"))).toEqual(["Quarterfinals", "Semifinals", "Final"]);
    expect(roundName(w(1), ms, "ROUND_ROBIN")).toBe("Round 1");
    expect(roundName({ bracket: "GROUP", round: 2, group: 1 }, ms, "GROUPS")).toMatch(/Round 2$/);
    expect(roundName(w(2), ms, "GROUPS")).toBe("Playoffs · Semifinals");
    expect(roundName({ bracket: "GRAND_FINAL", round: 2, group: null }, ms, "DOUBLE_ELIMINATION")).toBe("Bracket reset");
  });
});
