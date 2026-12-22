import type { PrismaClient } from "@prisma/client";

/**
 * A short fingerprint of everything visible on a tournament page that can change while people
 * watch it: settings and status (updatedAt), sign-ups, results, pending player reports and
 * team names. Pages poll it (LiveRefresh) and reload only when it changes. Null if not found.
 */
export async function tournamentVersion(db: PrismaClient, id: string) {
  const [t, completed, reports, names] = await Promise.all([
    db.tournament.findUnique({
      where: { id },
      select: { updatedAt: true, visibility: true, ownerId: true, _count: { select: { players: true, participants: true } } },
    }),
    db.match.count({ where: { tournamentId: id, status: "COMPLETED" } }),
    db.match.aggregate({ where: { tournamentId: id, reportedAt: { not: null } }, _count: { _all: true }, _max: { reportedAt: true } }),
    db.participant.findMany({ where: { tournamentId: id }, select: { name: true }, orderBy: { seed: "asc" } }),
  ]);
  if (!t) return null;
  const nameSum = names.reduce((h, p) => (h * 31 + [...p.name].reduce((a, c) => a + c.charCodeAt(0), 0)) % 1_000_000_007, 7);
  const version = [
    t.updatedAt.getTime(),
    t._count.players,
    t._count.participants,
    completed,
    reports._count._all,
    reports._max.reportedAt?.getTime() ?? 0,
    nameSum,
  ].join(".");
  return { version, visibility: t.visibility, ownerId: t.ownerId };
}
