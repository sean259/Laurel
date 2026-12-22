import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";
import { identify } from "@/lib/player-key";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";
import { matchBestOf, seriesError } from "@/lib/series";
import { reportScoreSchema } from "@/lib/validation";

const schema = z.object({ key: z.string().max(64) }).and(reportScoreSchema);

/**
 * Public, with a player key: a player in this match sends in the result. It waits on the match
 * until the organizer confirms it (which saves it like any score) or rejects it. Sending again
 * replaces the earlier report, from either player.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (await isRateLimited("JOIN_LIMITER", clientIp(req))) return tooManyRequests();
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { key, score1, score2 } = parsed.data;
  const db = getDb();
  const match = await db.match.findUnique({
    where: { id },
    select: {
      tournamentId: true,
      status: true,
      bracket: true,
      round: true,
      participant1Id: true,
      participant2Id: true,
      tournament: {
        select: { visibility: true, format: true, bestOf: true, finalsBestOf: true, matches: { select: { bracket: true, round: true } } },
      },
    },
  });
  if (!match || match.tournament.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const who = await identify(db, match.tournamentId, key);
  const inMatch = who?.participantId && [match.participant1Id, match.participant2Id].includes(who.participantId);
  if (!who || !inMatch) return NextResponse.json({ error: "Only players in this match can report its result" }, { status: 403 });
  if (match.status !== "READY") return NextResponse.json({ error: "This match isn't waiting for a result" }, { status: 409 });

  const problem = seriesError(matchBestOf(match.tournament, match, match.tournament.matches), score1, score2);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  await db.match.update({
    where: { id },
    data: { reportedScore1: score1, reportedScore2: score2, reportedBy: who.name, reportedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}

// Organizer: reject a reported result (the players can send a new one).
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  await getDb().match.update({
    where: { id },
    data: { reportedScore1: null, reportedScore2: null, reportedBy: null, reportedAt: null },
  });
  return NextResponse.json({ ok: true });
}
