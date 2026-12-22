import { describe, expect, it } from "vitest";
import { buildProfile, playerHref, type ProfileTournament } from "./profile";

const match = (id: string, p1: string, p2: string, winner: string | null, extra: Partial<ProfileTournament["matches"][number]> = {}): ProfileTournament["matches"][number] => ({
  participant1Id: p1,
  participant2Id: p2,
  score1: winner === p1 ? 2 : 0,
  score2: winner === p2 ? 2 : 0,
  winnerId: winner,
  status: "COMPLETED",
  bye: false,
  bracket: "WINNERS",
  round: 1,
  nextMatchId: "f",
  group: null,
  mvp: null,
  ...extra,
});

// A 4-team single elimination: A beats B, C beats D, A beats C in the final.
const teamCup: ProfileTournament = {
  id: "t1",
  name: "Friday Cup",
  game: "Mobile Legends (MLBB)",
  format: "SINGLE_ELIMINATION",
  status: "COMPLETED",
  teamSize: 2,
  createdAt: new Date("2026-12-01"),
  participants: [
    { id: "A", name: "Owls", members: ["Ana", "Ben"], seed: 1 },
    { id: "B", name: "Hawks", members: ["Cy", "Dee"], seed: 4 },
    { id: "C", name: "Foxes", members: ["Eli", "Fay"], seed: 2 },
    { id: "D", name: "Bears", members: ["Gus", "Hal"], seed: 3 },
  ],
  matches: [
    match("m1", "A", "B", "A", { mvp: "ana" }),
    match("m2", "C", "D", "C"),
    match("m3", "A", "C", "A", { round: 2, nextMatchId: null, mvp: "Ana" }),
  ],
};
const soloLeague: ProfileTournament = {
  id: "t2",
  name: "Chess Night",
  game: "Chess",
  format: "ROUND_ROBIN",
  status: "IN_PROGRESS",
  teamSize: 1,
  createdAt: new Date("2026-12-10"),
  participants: [
    { id: "x", name: "ANA", members: [], seed: 1 },
    { id: "y", name: "Zed", members: [], seed: 2 },
  ],
  matches: [match("r1", "x", "y", "y", { nextMatchId: null }), match("r2", "x", "y", null, { nextMatchId: null, status: "READY", score1: null, score2: null })],
};

describe("buildProfile", () => {
  it("gathers solo and team entries under one name, ignoring case", () => {
    const p = buildProfile("ana", [teamCup, soloLeague])!;
    expect(p.name).toBe("ANA"); // most recent spelling
    expect(p.rows.map((r) => r.name)).toEqual(["Chess Night", "Friday Cup"]);
    const cup = p.rows[1];
    expect(cup).toMatchObject({ team: "Owls", place: 1, placeLabel: "1st", wins: 2, losses: 0, mvps: 2 });
    expect(p.rows[0]).toMatchObject({ team: null, place: null, wins: 0, losses: 1 });
    expect(p.totals).toMatchObject({ events: 2, finished: 1, titles: 1, podiums: 1, wins: 2, losses: 1, mvps: 2, finalsMvps: 1 });
    expect(p.games).toEqual([
      { game: "Chess", events: 1 },
      { game: "Mobile Legends (MLBB)", events: 1 },
    ]);
  });

  it("gives shared places to knocked-out teams and nothing for unknown names", () => {
    expect(buildProfile("Cy", [teamCup])!.rows[0]).toMatchObject({ place: 3, placeLabel: "3rd–4th", wins: 0, losses: 1 });
    expect(buildProfile("Nobody", [teamCup, soloLeague])).toBeNull();
  });

  it("makes safe links", () => {
    expect(playerHref(" Ana / B ")).toBe("/players/Ana%20%2F%20B");
  });
});
