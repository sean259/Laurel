import { describe, expect, it } from "vitest";
import type { EngineMatch, Format, FormatOptions } from "./engine";
import { assignGroups, groupsError, groupTables, playoffSeeds } from "./groups";
import { applyChanges, generateInitialMatches, submitScore, undoResult } from "./report";
import { findChampion, findRunnerUp, findThirdPlace } from "./standings";

const players = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const seedOf = (id: string) => Number(id.slice(1));

/** Lower seed number always wins. */
function play(format: Format, ids: string[], ms: EngineMatch[], options: FormatOptions, until = (_: EngineMatch[]) => false) {
  for (let guard = 0; guard < 500; guard++) {
    if (until(ms)) return ms;
    const m = ms.find((x) => x.status === "READY");
    if (!m) return ms;
    const p1 = seedOf(m.participant1Id!) < seedOf(m.participant2Id!);
    ms = applyChanges(ms, submitScore({ format, participantIds: ids, matches: ms, matchId: m.id, score1: p1 ? 2 : 1, score2: p1 ? 1 : 2, options }));
  }
  throw new Error("did not finish");
}

const uniqueSlots = (ms: EngineMatch[]) => new Set(ms.map((m) => `${m.bracket}:${m.round}:${m.position}`)).size === ms.length;

describe("third-place match (single elimination)", () => {
  it.each([4, 5, 6, 8, 13, 16])("%i players: semifinal losers play for third", (n) => {
    const ids = players(n);
    const opts = { thirdPlace: true };
    let ms = generateInitialMatches("SINGLE_ELIMINATION", ids, opts);
    expect(ms.filter((m) => m.bracket === "THIRD_PLACE")).toHaveLength(1);
    expect(uniqueSlots(ms)).toBe(true);
    ms = play("SINGLE_ELIMINATION", ids, ms, opts);
    expect(ms.every((m) => m.status === "COMPLETED")).toBe(true);
    expect(findChampion("SINGLE_ELIMINATION", ids, ms)).toBe("p1");
    expect(findRunnerUp("SINGLE_ELIMINATION", ids, ms)).toBe("p2");
    expect(findThirdPlace(ms)).toBe("p3");
  });

  it("is skipped with fewer than 4 players, and when off", () => {
    expect(generateInitialMatches("SINGLE_ELIMINATION", players(3), { thirdPlace: true }).some((m) => m.bracket === "THIRD_PLACE")).toBe(false);
    expect(generateInitialMatches("SINGLE_ELIMINATION", players(8)).some((m) => m.bracket === "THIRD_PLACE")).toBe(false);
  });

  it("undoing a semifinal takes its loser back out of the third-place match", () => {
    const ids = players(4);
    const opts = { thirdPlace: true };
    let ms = generateInitialMatches("SINGLE_ELIMINATION", ids, opts);
    const semi = ms.find((m) => m.bracket === "WINNERS" && m.round === 1)!;
    ms = applyChanges(ms, submitScore({ format: "SINGLE_ELIMINATION", participantIds: ids, matches: ms, matchId: semi.id, score1: 1, score2: 0, options: opts }));
    expect(ms.find((m) => m.bracket === "THIRD_PLACE")!.participant1Id).toBe(semi.participant2Id);
    ms = applyChanges(ms, undoResult({ format: "SINGLE_ELIMINATION", participantIds: ids, matches: ms, matchId: semi.id, options: opts }));
    expect(ms.find((m) => m.bracket === "THIRD_PLACE")!.participant1Id).toBeNull();
  });
});

describe("groups", () => {
  it("snake-seeds entries into balanced groups", () => {
    expect(assignGroups(players(8), 2)).toEqual([["p1", "p4", "p5", "p8"], ["p2", "p3", "p6", "p7"]]);
    expect(assignGroups(players(10), 4).map((g) => g.length)).toEqual([3, 3, 2, 2]);
  });

  it("checks the settings against the number of entries", () => {
    expect(groupsError(8, 2, 2)).toBeNull();
    expect(groupsError(5, 3, 1)).toMatch(/at most 2 groups/);
    expect(groupsError(8, 4, 2)).toMatch(/at most 1 can go through/);
    expect(groupsError(4, 2, 1)).toBeNull();
  });

  it.each([
    [8, 2, 2, false],
    [10, 4, 2, true],
    [12, 3, 2, true],
    [16, 4, 2, false],
    [9, 3, 1, false],
    [24, 8, 2, true],
  ])("%i entries, %i groups, top %i: group stage, then the playoffs (third place %s)", (n, groupCount, advance, thirdPlace) => {
    const ids = players(n);
    const opts = { groupCount, advancePerGroup: advance, thirdPlace };
    let ms = generateInitialMatches("GROUPS", ids, opts);
    expect(uniqueSlots(ms)).toBe(true);
    expect(ms.every((m) => m.bracket === "GROUP" && m.status === "READY")).toBe(true);
    expect(new Set(ms.map((m) => m.group)).size).toBe(groupCount);

    // Nothing is drawn until the very last group match.
    ms = play("GROUPS", ids, ms, opts, (s) => s.filter((m) => m.status === "READY").length === 1);
    expect(ms.some((m) => m.bracket !== "GROUP")).toBe(false);
    ms = play("GROUPS", ids, ms, opts, (s) => s.some((m) => m.bracket === "WINNERS"));
    const playoffs = ms.filter((m) => m.bracket !== "GROUP");
    const entrants = new Set(playoffs.flatMap((m) => [m.participant1Id, m.participant2Id]).filter(Boolean));
    expect(entrants.size).toBeLessThanOrEqual(groupCount * advance);
    expect(uniqueSlots(ms)).toBe(true);

    // Every group winner is in the playoffs.
    for (const t of groupTables(ids, ms)) expect(playoffSeeds(ids, ms, advance)).toContain(t.standings[0].participantId);

    ms = play("GROUPS", ids, ms, opts);
    expect(ms.every((m) => m.status === "COMPLETED")).toBe(true);
    expect(findChampion("GROUPS", ids, ms)).toBe("p1");
    expect(findThirdPlace(ms) !== null).toBe(thirdPlace && groupCount * advance >= 4);
  });

  it("crosses groups: A's winner meets B's runner-up", () => {
    const ids = players(8);
    const opts = { groupCount: 2, advancePerGroup: 2 };
    const ms = play("GROUPS", ids, generateInitialMatches("GROUPS", ids, opts), opts, (s) => s.some((m) => m.bracket === "WINNERS"));
    const semis = ms.filter((m) => m.bracket === "WINNERS" && m.round === 1).map((m) => [m.participant1Id, m.participant2Id].sort());
    // Group A: p1 p4 p5 p8 → p1, p4. Group B: p2 p3 p6 p7 → p2, p3.
    expect(semis).toEqual(expect.arrayContaining([["p1", "p3"], ["p2", "p4"]]));
  });

  it("undoing a group result withdraws unplayed playoffs, and refuses once they've started", () => {
    const ids = players(8);
    const opts = { groupCount: 2, advancePerGroup: 2 };
    let ms = play("GROUPS", ids, generateInitialMatches("GROUPS", ids, opts), opts, (s) => s.some((m) => m.bracket === "WINNERS"));
    const lastGroup = ms.filter((m) => m.bracket === "GROUP").at(-1)!;
    const undone = applyChanges(ms, undoResult({ format: "GROUPS", participantIds: ids, matches: ms, matchId: lastGroup.id, options: opts }));
    expect(undone.some((m) => m.bracket !== "GROUP")).toBe(false);

    const semi = ms.find((m) => m.bracket === "WINNERS" && m.status === "READY")!;
    ms = applyChanges(ms, submitScore({ format: "GROUPS", participantIds: ids, matches: ms, matchId: semi.id, score1: 1, score2: 0, options: opts }));
    expect(() => undoResult({ format: "GROUPS", participantIds: ids, matches: ms, matchId: lastGroup.id, options: opts })).toThrow(/playoffs have started/);
  });

  it("correcting a group score redraws unplayed playoffs from the new table", () => {
    const ids = players(4);
    const opts = { groupCount: 2, advancePerGroup: 1 };
    let ms = play("GROUPS", ids, generateInitialMatches("GROUPS", ids, opts), opts, (s) => s.some((m) => m.bracket === "WINNERS"));
    const before = ms.find((m) => m.bracket === "WINNERS")!;
    const g = ms.find((m) => m.bracket === "GROUP")!;
    ms = applyChanges(ms, submitScore({ format: "GROUPS", participantIds: ids, matches: ms, matchId: g.id, score1: g.score1 === 2 ? 1 : 2, score2: g.score2 === 2 ? 1 : 2, options: opts }));
    const final = ms.filter((m) => m.bracket === "WINNERS");
    expect(final).toHaveLength(1);
    expect(final[0].id).not.toBe(before.id);
    expect([final[0].participant1Id, final[0].participant2Id]).toContain(g.participant2Id);
  });
});

describe("groups with random results", () => {
  /** Deterministic pseudo-random numbers so failures are reproducible. */
  const rng = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const snapshot = (ms: EngineMatch[]) =>
    ms.map((m) => `${m.bracket}:${m.group}:${m.round}:${m.position}:${m.participant1Id}:${m.participant2Id}:${m.score1}:${m.score2}:${m.winnerId}:${m.status}`).sort();

  it.each([
    [5, 2, 1],
    [8, 2, 2],
    [13, 4, 2],
    [16, 4, 3],
    [20, 5, 2],
  ])("%i entries, %i groups, top %i: plays to a champion, and undoing every result in reverse restores each state", (n, groupCount, advance) => {
    const ids = players(n);
    const opts = { groupCount, advancePerGroup: advance, thirdPlace: true };
    const rand = rng(n * 31 + groupCount);
    let ms = generateInitialMatches("GROUPS", ids, opts);
    const history: { before: string[]; key: string }[] = [];
    for (;;) {
      const ready = ms.filter((m) => m.status === "READY");
      if (!ready.length) break;
      const m = ready[Math.floor(rand() * ready.length)];
      history.push({ before: snapshot(ms), key: `${m.bracket}:${m.group}:${m.round}:${m.position}` });
      const p1 = rand() < 0.5;
      ms = applyChanges(ms, submitScore({ format: "GROUPS", participantIds: ids, matches: ms, matchId: m.id, score1: p1 ? 2 : 0, score2: p1 ? 0 : 2, options: opts }));
    }
    expect(ms.every((m) => m.status === "COMPLETED")).toBe(true);
    expect(findChampion("GROUPS", ids, ms)).toBeTruthy();
    for (const step of history.reverse()) {
      const m = ms.find((x) => `${x.bracket}:${x.group}:${x.round}:${x.position}` === step.key)!;
      ms = applyChanges(ms, undoResult({ format: "GROUPS", participantIds: ids, matches: ms, matchId: m.id, options: opts }));
      expect(snapshot(ms)).toEqual(step.before);
    }
  });
});
