import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";
import { gameMessage, postLater } from "@/lib/discord";
import { notifyResult, resultContext } from "@/lib/discord-events";
import { canAddGame, seriesWinner, tally } from "@/lib/series-games";
import { siteOrigin } from "@/lib/origin";
import { runMatchChange } from "@/lib/persist";
import { submitScore } from "@/lib/report";
import { roundName } from "@/lib/round-name";
import { matchBestOf } from "@/lib/series";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({ winner: z.union([z.literal(1), z.literal(2)]) });

async function load(id: string) {
  const db = getDb();
  const m = await db.match.findUnique({ where: { id }, select: { tournamentId: true } });
  if (!m) return null;
  const t = await db.tournament.findUnique({
    where: { id: m.tournamentId },
    select: {
      id: true,
      name: true,
      status: true,
      format: true,
      bestOf: true,
      finalsBestOf: true,
      discordWebhook: true,
      discordGames: true,
      participants: { select: { id: true, name: true } },
      matches: true,
    },
  });
  const match = t?.matches.find((x) => x.id === id);
  return t && match ? { db, t, match, bestOf: matchBestOf(t, match, t.matches) } : null;
}

const conflict = () => NextResponse.json({ error: "Someone else just entered a game. Reload and try again." }, { status: 409 });

/**
 * Organizers: record who won the next game of a best-of series. The game that decides the series
 * saves the match result (advancing the winner) exactly like entering the final score.
 */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say which side won the game" }, { status: 400 });
  const loaded = await load(id);
  if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { db, t, match, bestOf } = loaded;
  if (t.status !== "IN_PROGRESS" || match.status !== "READY" || !match.participant1Id || !match.participant2Id) {
    return NextResponse.json({ error: "This match isn't being played right now" }, { status: 409 });
  }
  if (!canAddGame(match.games, bestOf)) return NextResponse.json({ error: "This match is a single game or already decided" }, { status: 409 });

  const games = [...match.games, parsed.data.winner];
  // Only if nobody changed the games in the meantime.
  const saved = await db.match.updateMany({ where: { id, status: "READY", games: { equals: match.games } }, data: { games } });
  if (saved.count === 0) return conflict();
  const [s1, s2] = tally(games);

  if (seriesWinner(games, bestOf) === null) {
    await db.tournament.update({ where: { id: t.id }, data: { updatedAt: new Date() } }); // live pages refresh
    if (t.discordWebhook && t.discordGames) {
      const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
      postLater(
        t.discordWebhook,
        gameMessage({
          name: t.name,
          url: `${await siteOrigin()}/tournaments/${t.id}`,
          round: roundName(match, t.matches, t.format),
          game: games.length,
          p1: names[match.participant1Id],
          p2: names[match.participant2Id],
          s1,
          s2,
          winner: parsed.data.winner,
        }),
      );
    }
    return NextResponse.json({ ok: true, games, done: false });
  }

  // The deciding game: save the series result.
  const before = await resultContext(db, id);
  const res = await runMatchChange(id, (tt) =>
    submitScore({ format: tt.format, participantIds: tt.participants.map((p) => p.id), matches: tt.matches, matchId: id, score1: s1, score2: s2, options: tt }),
  );
  if (!res.ok) {
    await db.match.updateMany({ where: { id, games: { equals: games } }, data: { games: match.games } });
    return res;
  }
  if (before) await notifyResult(db, id, before);
  return NextResponse.json({ ok: true, games, done: true });
}

/** Organizers: take back the last game entered (while the series is still going). */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const loaded = await load(id);
  if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { db, t, match } = loaded;
  if (match.status !== "READY" || match.games.length === 0) return NextResponse.json({ error: "No game to take back" }, { status: 409 });
  const saved = await db.match.updateMany({ where: { id, status: "READY", games: { equals: match.games } }, data: { games: match.games.slice(0, -1) } });
  if (saved.count === 0) return conflict();
  await db.tournament.update({ where: { id: t.id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
