import { describe, expect, it } from "vitest";
import { buildLeaderboard, likePattern } from "./leaderboard";
import type { ProfileTournament } from "./profile";

type M = ProfileTournament["matches"][number];
const match = (p1: string, p2: string, winner: string, extra: Partial<M> = {}): M => ({
  participant1Id: p1, participant2Id: p2, score1: winner === p1 ? 1 : 0, score2: winner === p2 ? 1 : 0, winnerId: winner,
  status: "COMPLETED", bye: false, bracket: "WINNERS", round: 1, nextMatchId: "f", group: null, mvp: null, ...extra,
});
const cup = (id: string, date: string, teams: [string, string[]][], winnerOrder: [string, string, string]): ProfileTournament => {
  const [a, b, c] = winnerOrder; // a beats b in the semi... simplified 3-entry knockout: a beats c, then a beats b in the final
  return {
    id, name: id, game: "MLBB", format: "SINGLE_ELIMINATION", status: "COMPLETED", teamSize: 2, createdAt: new Date(date),
    participants: teams.map(([n, members], i) => ({ id: n, name: n, members, seed: i + 1 })),
    matches: [
      match(b, "BYE", b, { bye: true, score1: null, score2: null, participant2Id: null }),
      match(a, c, a, { mvp: "ana" }),
      match(a, b, a, { round: 2, nextMatchId: null, mvp: "Ben" }),
    ],
  };
};

describe("buildLeaderboard", () => {
  const t1 = cup("t1", "2026-12-01", [["Owls", ["Ana", "Ben"]], ["Hawks", ["Cy", "Dee"]], ["Foxes", ["Eli", "Fay"]]], ["Owls", "Hawks", "Foxes"]);
  const t2 = cup("t2", "2026-12-08", [["Hawks", ["ANA", "Cy"]], ["Owls", ["Ben", "Dee"]], ["Foxes", ["Eli", "Fay"]]], ["Hawks", "Owls", "Foxes"]);

  it("adds up titles, wins and MVPs per player across tournaments", () => {
    const rows = buildLeaderboard([t1, t2]);
    const ana = rows.find((r) => r.name.toLowerCase() === "ana")!;
    expect(ana).toMatchObject({ name: "ANA", events: 2, titles: 2, podiums: 2, wins: 4, losses: 0, mvps: 2 });
    expect(rows[0].name).toBe("ANA"); // most titles first
    expect(rows.find((r) => r.name === "Eli")).toMatchObject({ titles: 0, podiums: 2, wins: 0, losses: 2 });
  });

  it("sorts by wins or MVPs", () => {
    expect(buildLeaderboard([t1, t2], "mvps").slice(0, 2).map((r) => r.name)).toEqual(["ANA", "Ben"]);
    expect(buildLeaderboard([t1, t2], "wins")[0].name).toBe("ANA");
  });

  it("escapes LIKE wildcards", () => {
    expect(likePattern("50%_a")).toBe("%50\\%\\_a%");
  });
});
