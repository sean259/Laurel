import { denyUnlessOrganizer } from "@/lib/access";
import { runMatchChange } from "@/lib/persist";
import { undoResult } from "@/lib/report";
import { getDb } from "@/lib/db";

// Clear a match result. Refuses if later matches already depend on it.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const res = await runMatchChange(id, (t) =>
    undoResult({
      format: t.format,
      participantIds: t.participants.map((p) => p.id),
      matches: t.matches,
      matchId: id,
      options: t,
    }),
  );
  if (res.ok) {
    // Played game by game: undoing the result takes back the deciding game, so the series resumes.
    const db = getDb();
    const m = await db.match.findUnique({ where: { id }, select: { games: true, status: true } });
    if (m && m.status === "READY" && m.games.length > 0) await db.match.update({ where: { id }, data: { games: m.games.slice(0, -1) } });
  }
  return res;
}
