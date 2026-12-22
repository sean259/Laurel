import { describe, expect, it } from "vitest";
import { canAddGame, gamesMatch, seriesWinner, tally } from "./series-games";

describe("game-by-game", () => {
  it("counts games and finds the series winner", () => {
    expect(tally([1, 2, 1])).toEqual([2, 1]);
    expect(seriesWinner([1, 2], 3)).toBeNull();
    expect(seriesWinner([1, 2, 1], 3)).toBe(1);
    expect(seriesWinner([2, 2, 1, 2], 5)).toBe(2);
    expect(seriesWinner([2, 2, 1, 2], 7)).toBeNull();
    expect(seriesWinner([2, 2, 2], 5)).toBe(2);
  });
  it("stops adding games once someone has won, and only for series", () => {
    expect(canAddGame([1], 3)).toBe(true);
    expect(canAddGame([1, 1], 3)).toBe(false);
    expect(canAddGame([], 1)).toBe(false);
  });
  it("checks games against a final score", () => {
    expect(gamesMatch([1, 2, 1], 2, 1)).toBe(true);
    expect(gamesMatch([1], 2, 0)).toBe(false);
  });
});
