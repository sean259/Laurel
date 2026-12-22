import { describe, expect, it } from "vitest";
import { findGame, presetSummary } from "./games";
import { freeAgents, parseSquadLine, shortTeams, squadLine, squadsError, teamsFromAgents } from "./squads";

describe("squad lines", () => {
  it("round-trips", () => {
    const s = { name: "Night Owls", members: ["Ana", "Ben", "Cy"], roles: ["", "", ""] };
    expect(parseSquadLine(squadLine(s))).toEqual(s);
  });
  it("trims and drops empty names", () => {
    expect(parseSquadLine("  Falcons :  A, B ,, C ")).toEqual({ name: "Falcons", members: ["A", "B", "C"], roles: ["", "", ""] });
  });
  it("checks roster size, subs, duplicates and team names", () => {
    const ok = { name: "A", members: ["1", "2"] };
    expect(squadsError([ok, { name: "B", members: ["3", "4", "5"] }], 2)).toBeNull();
    // Short-handed is fine until the start (teammates can join from the invite link).
    expect(squadsError([{ name: "A", members: ["1"] }], 2)).toBeNull();
    expect(squadsError([{ name: "A", members: [] }], 2)).toMatch(/at least one/);
    expect(squadsError([{ name: "A", members: ["Jo", "Al"] }, { name: "B", members: ["jo", "Cy"] }], 2)).toMatch(/jo is on two teams/);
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

describe("free agents and short teams", () => {
  const teams = [
    { name: "Owls", members: ["Ana", "Ben", "Cy"] },
    { name: "Jays", members: ["Dee", "Eli", "Fay", "Gus", "Hal"] },
  ];
  it("finds teams that still need players", () => {
    expect(shortTeams(teams, 5)).toEqual([{ name: "Owls", have: 3 }]);
  });
  it("free agents are sign-ups on no roster", () => {
    expect(freeAgents([{ name: "ana" }, { name: "Ivy" }, { name: "Jo" }], teams).map((p) => p.name)).toEqual(["Ivy", "Jo"]);
  });
  it("forms full teams from free agents and leaves the rest", () => {
    const r = teamsFromAgents(["a", "b", "c", "d", "e", "f", "g"], 3, ["Free Agents 1"]);
    expect(r.teams).toEqual([
      { name: "Free Agents 2", members: ["a", "b", "c"] },
      { name: "Free Agents 3", members: ["d", "e", "f"] },
    ]);
    expect(r.left).toEqual(["g"]);
  });
});

describe("roles in squad lines", () => {
  it("reads and writes 'Player (Role)'", async () => {
    const { parseSquadLine, squadLine, squadOf, missingRoles } = await import("./squads");
    const s = parseSquadLine("Night Owls: Ana (Jungler), Ben, Cy (Roamer)");
    expect(s).toEqual({ name: "Night Owls", members: ["Ana", "Ben", "Cy"], roles: ["Jungler", "", "Roamer"] });
    expect(squadLine(s)).toBe("Night Owls: Ana (Jungler), Ben, Cy (Roamer)");
    // Older teams stored without roles still line up.
    expect(squadOf({ name: "X", members: ["A", "B"], memberRoles: [] }).roles).toEqual(["", ""]);
    expect(missingRoles(["Gold lane", "Jungler", "Roamer"], ["jungler", ""])).toEqual(["Gold lane", "Roamer"]);
  });
});
