import type { PrismaClient, Tournament } from "@prisma/client";
import { findChampion } from "./standings";

/** Champions' names for finished tournaments in a list (two small queries, at most `cap` tournaments). */
export async function championNames(db: PrismaClient, tournaments: Pick<Tournament, "id" | "status" | "format">[], cap = 24): Promise<Map<string, string>> {
  const done = tournaments.filter((t) => t.status === "COMPLETED").slice(0, cap);
  const out = new Map<string, string>();
  if (done.length === 0) return out;
  const ids = done.map((t) => t.id);
  const [matches, participants] = await Promise.all([
    db.match.findMany({
      where: { tournamentId: { in: ids } },
      select: { tournamentId: true, participant1Id: true, participant2Id: true, score1: true, score2: true, winnerId: true, status: true, bye: true, bracket: true, round: true, nextMatchId: true },
    }),
    db.participant.findMany({ where: { tournamentId: { in: ids } }, select: { id: true, name: true, tournamentId: true }, orderBy: { seed: "asc" } }),
  ]);
  for (const t of done) {
    const ps = participants.filter((p) => p.tournamentId === t.id);
    const winner = findChampion(
      t.format,
      ps.map((p) => p.id),
      matches.filter((m) => m.tournamentId === t.id),
    );
    const name = ps.find((p) => p.id === winner)?.name;
    if (name) out.set(t.id, name);
  }
  return out;
}
