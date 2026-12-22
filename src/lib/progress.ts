import type { PrismaClient } from "@prisma/client";

export type Progress = { played: number; total: number };

/** Matches played out of all real (non-bye) matches, for many tournaments in one query. */
export async function matchProgress(db: PrismaClient, ids: string[]): Promise<Map<string, Progress>> {
  const out = new Map<string, Progress>();
  if (ids.length === 0) return out;
  const rows = await db.match.groupBy({
    by: ["tournamentId", "status"],
    where: { tournamentId: { in: ids }, bye: false },
    _count: { _all: true },
  });
  for (const r of rows) {
    const p = out.get(r.tournamentId) ?? { played: 0, total: 0 };
    p.total += r._count._all;
    if (r.status === "COMPLETED") p.played += r._count._all;
    out.set(r.tournamentId, p);
  }
  return out;
}
