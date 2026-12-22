import type { Prisma } from "@prisma/client";

/**
 * Removes everyone who hasn't checked in from a draft tournament. Solo and squad entries are
 * re-seeded 1..n in their current order; for random teams (pool) the no-show players go and so do
 * the mixed teams, which the organizer mixes again. Returns how many were removed.
 */
export async function removeNoShows(tx: Prisma.TransactionClient, tournamentId: string, pool: boolean): Promise<number> {
  if (pool) {
    const { count } = await tx.player.deleteMany({ where: { tournamentId, checkedIn: false } });
    if (count > 0) await tx.participant.deleteMany({ where: { tournamentId } });
    return count;
  }
  const { count } = await tx.participant.deleteMany({ where: { tournamentId, checkedIn: false } });
  if (count > 0) {
    // Close the gaps in the seed list. Seeds are unique per tournament, so park them below zero first.
    const left = await tx.participant.findMany({ where: { tournamentId }, orderBy: { seed: "asc" }, select: { id: true } });
    for (const [i, p] of left.entries()) await tx.participant.update({ where: { id: p.id }, data: { seed: -(i + 1) } });
    for (const [i, p] of left.entries()) await tx.participant.update({ where: { id: p.id }, data: { seed: i + 1 } });
  }
  return count;
}
