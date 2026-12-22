import type { PrismaClient } from "@prisma/client";
import { newInviteCode } from "./player-key";
import { MAX_ENTRIES } from "./validation";

/**
 * Moves people (or squads) from the waitlist into free spots, oldest first. Call it after anything
 * that can open a spot before the start: removing entries, removing no-shows, raising the limit.
 * Best effort: if it clashes with a sign-up happening at the same moment, the next change retries.
 * Returns how many moved in.
 */
export async function promoteWaitlist(db: PrismaClient, tournamentId: string): Promise<number> {
  const t = await db.tournament.findUnique({
    where: { id: tournamentId },
    select: { status: true, maxEntries: true, teamSize: true, teamMode: true, _count: { select: { players: true, participants: true, waitlist: true } } },
  });
  if (!t || t.status !== "DRAFT" || t._count.waitlist === 0) return 0;
  const squads = t.teamSize > 1 && t.teamMode === "SQUADS";
  const pool = t.teamSize > 1 && !squads; // random teams: players join the pool
  const free = (t.maxEntries ?? MAX_ENTRIES) - (pool ? t._count.players : t._count.participants);
  if (free <= 0) return 0;

  const next = await db.waitlistEntry.findMany({ where: { tournamentId }, orderBy: { createdAt: "asc" }, take: free });
  const last = await db.participant.aggregate({ where: { tournamentId }, _max: { seed: true } });
  let seed = last._max.seed ?? 0;
  try {
    await db.$transaction([
      ...next.map((e) =>
        pool
          ? db.player.create({ data: { name: e.name, playerKey: e.playerKey, role: e.memberRoles[0] || null, tournamentId } })
          : db.participant.create({
              data: {
                name: e.name,
                playerKey: e.playerKey,
                seed: ++seed,
                tournamentId,
                ...(squads && { members: e.members, memberRoles: e.memberRoles, inviteCode: newInviteCode() }),
              },
            }),
      ),
      db.waitlistEntry.deleteMany({ where: { id: { in: next.map((e) => e.id) } } }),
      // A new player in the pool means any mixed teams no longer include everyone (as in sign-up).
      ...(pool ? [db.participant.deleteMany({ where: { tournamentId } })] : []),
      db.tournament.update({ where: { id: tournamentId }, data: { updatedAt: new Date() } }),
    ]);
  } catch {
    return 0;
  }
  return next.length;
}

/** Someone's place on the waitlist (1 = next in), from their key's hash. */
export async function waitlistPlace(db: PrismaClient, tournamentId: string, playerKey: string): Promise<{ name: string; place: number } | null> {
  const me = await db.waitlistEntry.findFirst({ where: { tournamentId, playerKey }, select: { name: true, createdAt: true } });
  if (!me) return null;
  const ahead = await db.waitlistEntry.count({ where: { tournamentId, createdAt: { lt: me.createdAt } } });
  return { name: me.name, place: ahead + 1 };
}
