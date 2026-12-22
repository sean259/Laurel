import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUserId } from "@/lib/access";
import { getDb } from "@/lib/db";
import { hashKey, identify, KEY_PATTERN } from "@/lib/player-key";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";

const schema = z.union([
  // A player (or squad captain) checking themselves in with their key, while check-in is open.
  z.object({ key: z.string().max(64), checkedIn: z.boolean().default(true) }),
  // The organizer checking anyone in or out by name, at any time before the start.
  z.object({ name: z.string().trim().min(1).max(60), checkedIn: z.boolean() }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (await isRateLimited("JOIN_LIMITER", clientIp(req))) return tooManyRequests();
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({
    where: { id },
    select: { status: true, visibility: true, ownerId: true, checkInOpen: true, teamSize: true, teamMode: true },
  });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (t.status !== "DRAFT") return NextResponse.json({ error: "The tournament has already started" }, { status: 409 });
  const pool = t.teamSize > 1 && t.teamMode !== "SQUADS"; // random teams: players check in, not teams
  const { checkedIn } = parsed.data;

  let count: number;
  if ("key" in parsed.data) {
    if (t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!t.checkInOpen) return NextResponse.json({ error: "Check-in isn't open yet" }, { status: 409 });
    if (!KEY_PATTERN.test(parsed.data.key)) return NextResponse.json({ error: "Unknown player" }, { status: 403 });
    const where = { tournamentId: id, playerKey: await hashKey(parsed.data.key) };
    count = (pool ? await db.player.updateMany({ where, data: { checkedIn } }) : await db.participant.updateMany({ where, data: { checkedIn } })).count;
    if (count === 0 && t.teamSize > 1 && !pool) {
      // Squads: a teammate (not the captain) checks in for their team.
      const who = await identify(db, id, parsed.data.key);
      if (who && !who.participantId) return NextResponse.json({ error: "You're not on a team yet, so there's nothing to check in." }, { status: 409 });
      if (who?.participantId) count = (await db.participant.updateMany({ where: { id: who.participantId, tournamentId: id }, data: { checkedIn } })).count;
    }
    if (count === 0) return NextResponse.json({ error: "Unknown player" }, { status: 403 });
  } else {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "Sign in to do that" }, { status: 401 });
    if (t.ownerId !== userId) return NextResponse.json({ error: "Only the organizer can manage this tournament" }, { status: 403 });
    const where = { tournamentId: id, name: { equals: parsed.data.name, mode: "insensitive" as const } };
    count = (pool ? await db.player.updateMany({ where, data: { checkedIn } }) : await db.participant.updateMany({ where, data: { checkedIn } })).count;
    if (count === 0) return NextResponse.json({ error: "No one with that name" }, { status: 404 });
  }
  // Bump updatedAt so open pages pick the change up (see lib/version.ts).
  await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
