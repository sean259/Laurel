import { describe, expect, it } from "vitest";
import { findGame, presetSummary } from "./games";
import { parseSquadLine, squadLine, squadsError } from "./squads";

describe("squad lines", () => {
  it("round-trips", () => {
    const s = { name: "Night Owls", members: ["Ana", "Ben", "Cy"] };
    expect(parseSquadLine(squadLine(s))).toEqual(s);
  });
  it("trims and drops empty names", () => {
    expect(parseSquadLine("  Falcons :  A, B ,, C ")).toEqual({ name: "Falcons", members: ["A", "B", "C"] });
  });
  it("checks roster size, subs, duplicates and team names", () => {
    const ok = { name: "A", members: ["1", "2"] };
    expect(squadsError([ok, { name: "B", members: ["3", "4", "5"] }], 2)).toBeNull();
    expect(squadsError([{ name: "A", members: ["1"] }], 2)).toMatch(/add 2 players/);
    expect(squadsError([{ name: "A", members: ["1", "2", "3", "4", "5"] }], 2)).toMatch(/at most 4/);
    expect(squadsError([{ name: "A", members: ["Jo", "jo"] }], 2)).toMatch(/twice/);
    expect(squadsError([ok, { name: "a", members: ["3", "4"] }], 2)).toMatch(/Two squads/);
    expect(squadsError([{ name: "", members: ["1", "2"] }], 2)).toMatch(/team name/);
  });
});

describe("game presets", () => {
  it("finds games by name, ignoring case, and MLBB by its short name", () => {
    expect(findGame("valorant")?.teamSize).toBe(5);
    expect(findGame("MLBB")?.name).toBe("Mobile Legends (MLBB)");
    expect(findGame("mobile legends")?.teamMode).toBe("SQUADS");
    expect(findGame("Underwater hockey")).toBeUndefined();
  });
  it("summarizes a preset", () => {
    expect(presetSummary(findGame("MLBB")!)).toBe("5v5 squads · Best of 3 · final Bo5");
    expect(presetSummary(findGame("Chess")!)).toBe("1v1 · Single game · final Bo3");
  });
});
