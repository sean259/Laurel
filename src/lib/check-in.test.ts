import { describe, expect, it } from "vitest";
import type { Prisma } from "@prisma/client";
import { removeNoShows } from "./check-in";

type Row = { id: string; seed: number; checkedIn: boolean };

/** Just enough of a transaction client, over in-memory rows, enforcing unique seeds. */
function fakeTx(participants: Row[], players: { id: string; checkedIn: boolean }[]) {
  const tx = {
    participant: {
      deleteMany: async ({ where }: { where: { checkedIn?: boolean } }) => {
        const before = participants.length;
        participants = where.checkedIn === undefined ? [] : participants.filter((p) => p.checkedIn !== where.checkedIn);
        return { count: before - participants.length };
      },
      findMany: async () => [...participants].sort((a, b) => a.seed - b.seed).map(({ id }) => ({ id })),
      update: async ({ where, data }: { where: { id: string }; data: { seed: number } }) => {
        if (participants.some((p) => p.seed === data.seed && p.id !== where.id)) throw new Error(`seed ${data.seed} taken`);
        participants.find((p) => p.id === where.id)!.seed = data.seed;
      },
    },
    player: {
      deleteMany: async ({ where }: { where: { checkedIn: boolean } }) => {
        const before = players.length;
        players = players.filter((p) => p.checkedIn !== where.checkedIn);
        return { count: before - players.length };
      },
    },
  };
  return { tx: tx as unknown as Prisma.TransactionClient, state: () => ({ participants, players }) };
}

describe("removeNoShows", () => {
  it("removes unchecked entries and closes the seed gaps in order", async () => {
    const { tx, state } = fakeTx(
      [
        { id: "a", seed: 1, checkedIn: true },
        { id: "b", seed: 2, checkedIn: false },
        { id: "c", seed: 3, checkedIn: true },
        { id: "d", seed: 4, checkedIn: false },
        { id: "e", seed: 5, checkedIn: true },
      ],
      [],
    );
    expect(await removeNoShows(tx, "t", false)).toBe(2);
    expect(state().participants.map((p) => [p.id, p.seed])).toEqual([["a", 1], ["c", 2], ["e", 3]]);
  });

  it("does nothing when everyone is here", async () => {
    const { tx, state } = fakeTx([{ id: "a", seed: 1, checkedIn: true }], []);
    expect(await removeNoShows(tx, "t", false)).toBe(0);
    expect(state().participants).toHaveLength(1);
  });

  it("random teams: drops no-show players and the mixed teams", async () => {
    const { tx, state } = fakeTx([{ id: "team", seed: 1, checkedIn: false }], [
      { id: "p1", checkedIn: true },
      { id: "p2", checkedIn: false },
    ]);
    expect(await removeNoShows(tx, "t", true)).toBe(1);
    expect(state().players.map((p) => p.id)).toEqual(["p1"]);
    expect(state().participants).toHaveLength(0);
  });
});
