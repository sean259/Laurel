import { describe, expect, it } from "vitest";
import { isFinal, matchBestOf, seriesError, winsNeeded } from "./series";

describe("series scores", () => {
  it("single game: any untied score", () => {
    expect(seriesError(1, 21, 17)).toBeNull();
    expect(seriesError(1, 3, 3)).toMatch(/tied/);
  });

  it("best of 3: the winner has exactly 2 games", () => {
    expect(winsNeeded(3)).toBe(2);
    expect(seriesError(3, 2, 0)).toBeNull();
    expect(seriesError(3, 1, 2)).toBeNull();
    expect(seriesError(3, 3, 1)).toMatch(/Best of 3/);
    expect(seriesError(3, 1, 0)).toMatch(/Best of 3/);
    expect(seriesError(3, 2, 2)).toMatch(/tied/);
  });

  it("best of 5 and 7", () => {
    expect(seriesError(5, 3, 2)).toBeNull();
    expect(seriesError(5, 2, 1)).not.toBeNull();
    expect(seriesError(7, 4, 3)).toBeNull();
    expect(seriesError(7, 4, 4)).not.toBeNull();
  });
});

describe("finals", () => {
  const se = [1, 1, 2, 3].map((round) => ({ bracket: "WINNERS", round }));
  it("single elimination final is the last round", () => {
    expect(isFinal("SINGLE_ELIMINATION", se[3], se)).toBe(true);
    expect(isFinal("SINGLE_ELIMINATION", se[2], se)).toBe(false);
  });
  it("double elimination final is the grand final", () => {
    const gf = { bracket: "GRAND_FINAL", round: 1 };
    expect(isFinal("DOUBLE_ELIMINATION", gf, [...se, gf])).toBe(true);
    expect(isFinal("DOUBLE_ELIMINATION", se[3], [...se, gf])).toBe(false);
  });
  it("round robin has no final", () => {
    expect(isFinal("ROUND_ROBIN", se[3], se)).toBe(false);
  });
  it("finals length overrides only the final", () => {
    const t = { format: "SINGLE_ELIMINATION", bestOf: 3, finalsBestOf: 5 };
    expect(matchBestOf(t, se[3], se)).toBe(5);
    expect(matchBestOf(t, se[0], se)).toBe(3);
    expect(matchBestOf({ ...t, finalsBestOf: null }, se[3], se)).toBe(3);
  });
});
