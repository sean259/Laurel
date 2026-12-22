import { NextResponse } from "next/server";
import { denyUnlessOrganizer } from "@/lib/access";
import { runMatchChange } from "@/lib/persist";
import { getDb } from "@/lib/db";
import { notifyResult, resultContext } from "@/lib/discord-events";
import { gamesMatch } from "@/lib/series-games";
import { EngineError } from "@/lib/engine";
import { submitScore } from "@/lib/report";
import { matchBestOf, seriesError } from "@/lib/series";
import { reportScoreSchema } from "@/lib/validation";

// Report a score for a ready match, or correct the score of a finished one.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const parsed = reportScoreSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { score1, score2 } = parsed.data;

  const db = getDb();
  const before = await resultContext(db, id); // null when there's no Discord channel
  const res = await runMatchChange(id, (t) => {
    const match = t.matches.find((m) => m.id === id);
    const problem = match && seriesError(matchBestOf(t, match, t.matches), score1, score2);
    if (problem) throw new EngineError(problem);
    return submitScore({
      format: t.format,
      participantIds: t.participants.map((p) => p.id),
      matches: t.matches,
      matchId: id,
      score1,
      score2,
      options: t,
    });
  });
  // Post the result (and the final placements, if that was the last match) to Discord.
  if (res.ok) {
    // Games entered one by one that don't add up to the score typed in are out of date.
    const m = await db.match.findUnique({ where: { id }, select: { games: true, score1: true, score2: true } });
    if (m && m.games.length > 0 && !gamesMatch(m.games, m.score1, m.score2)) await db.match.update({ where: { id }, data: { games: [] } });
    if (before) await notifyResult(db, id, before);
  }
  return res;
}
