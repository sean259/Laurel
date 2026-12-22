import { describe, expect, it } from "vitest";
import { mixTeams, teamCount, teamNames } from "./teams";

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);

describe("mixTeams", () => {
  it("makes full teams when numbers divide evenly", () => {
    const teams = mixTeams(names(10), 5);
    expect(teams).toHaveLength(2);
    expect(teams.every((t) => t.length === 5)).toBe(true);
  });

  it("uses every player exactly once", () => {
    const teams = mixTeams(names(9), 2);
    expect(teams.flat().sort()).toEqual(names(9).sort());
  });

  it("spreads leftovers so team sizes differ by at most one", () => {
    const teams = mixTeams(names(7), 2);
    expect(teams).toHaveLength(3);
    expect(teams.map((t) => t.length).sort()).toEqual([2, 2, 3]);
  });

  it("needs enough players for two teams", () => {
    expect(() => mixTeams(names(3), 2)).toThrow(/at least 4/);
    expect(teamCount(3, 2)).toBe(1);
  });

  it("is random", () => {
    const seen = new Set(Array.from({ length: 20 }, () => JSON.stringify(mixTeams(names(8), 2))));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("teamNames", () => {
  it("names a first mix Team 1…N", () => {
    expect(teamNames([], 3)).toEqual(["Team 1", "Team 2", "Team 3"]);
  });
  it("keeps chosen names on a re-mix, in seed order", () => {
    expect(teamNames(["Red", "Blue", "Team 3"], 3)).toEqual(["Red", "Blue", "Team 3"]);
  });
  it("drops names when there are fewer teams, and adds Team N when there are more", () => {
    expect(teamNames(["Red", "Blue", "Green"], 2)).toEqual(["Red", "Blue"]);
    expect(teamNames(["Red", "Blue"], 4)).toEqual(["Red", "Blue", "Team 3", "Team 4"]);
  });
  it("never repeats a name already in use", () => {
    expect(teamNames(["Team 3", "Blue"], 3)).toEqual(["Team 3", "Blue", "Team 4"]);
  });
});

describe("mixTeamsByRole", async () => {
  const { mixTeamsByRole } = await import("./teams");
  const ROLES = ["Gold lane", "EXP lane", "Mid lane", "Jungler", "Roamer"];
  const people = (spec: [string, number][]) => spec.flatMap(([role, n]) => Array.from({ length: n }, (_, i) => ({ name: `${role || "flex"}-${i}`, role: role || null })));
  const roleCount = (team: { role: string | null }[], role: string) => team.filter((p) => p.role === role).length;

  it("gives each team one of each role when there are enough", () => {
    for (let run = 0; run < 50; run++) {
      const teams = mixTeamsByRole(people(ROLES.map((r) => [r, 2])), ROLES, 5);
      expect(teams).toHaveLength(2);
      for (const t of teams) for (const r of ROLES) expect(roleCount(t, r)).toBe(1);
    }
  });

  it("spreads a crowded role evenly and fills gaps with flexible players", () => {
    for (let run = 0; run < 50; run++) {
      // 3 teams of 5: 4 Junglers, 3 Roamers, 8 flexible.
      const teams = mixTeamsByRole(people([["Jungler", 4], ["Roamer", 3], ["", 8]]), ROLES, 5);
      expect(teams.map((t) => t.length).sort()).toEqual([5, 5, 5]);
      const jungle = teams.map((t) => roleCount(t, "Jungler")).sort();
      expect(jungle).toEqual([1, 1, 2]);
      for (const t of teams) expect(roleCount(t, "Roamer")).toBe(1);
    }
  });

  it("keeps everyone and the usual sizes with leftovers", () => {
    const list = people([["Mid lane", 3], ["", 8]]); // 11 players, teams of 5 → 2 teams: 6 and 5
    const teams = mixTeamsByRole(list, ROLES, 5);
    expect(teams.flat()).toHaveLength(11);
    expect(teams.map((t) => t.length).sort()).toEqual([5, 6]);
    expect(teams.map((t) => roleCount(t, "Mid lane")).sort()).toEqual([1, 2]);
  });

  it("lists each team in role order, flexible players last; unknown roles count as flexible", () => {
    const teams = mixTeamsByRole(
      [
        { name: "a", role: "roamer" },
        { name: "b", role: null },
        { name: "c", role: "Gold lane" },
        { name: "d", role: "Tank" },
      ],
      ROLES,
      2,
    );
    for (const t of teams) {
      const order = t.map((p) => (p.role ? ROLES.findIndex((r) => r.toLowerCase() === p.role!.toLowerCase()) : 99)).map((i) => (i < 0 ? 99 : i));
      expect(order).toEqual([...order].sort((x, y) => x - y));
    }
    expect(() => mixTeamsByRole([{ name: "a", role: null }], ROLES, 2)).toThrow();
  });
});
