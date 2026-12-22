import { NextResponse } from "next/server";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";
import { newPlayerKey } from "@/lib/player-key";
import { renameSchema } from "@/lib/validation";

/**
 * Organizer: make a personal link for a player (for anyone added by hand, or who lost theirs).
 * A new link replaces the player's earlier one. Solo: the bracket entry; teams: the pool player.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = renameSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { teamSize: true, teamMode: true, visibility: true } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (t.visibility === "PRIVATE") {
    return NextResponse.json({ error: "Private tournaments can't be opened by players. Make it unlisted first." }, { status: 409 });
  }
  const { key, hash: playerKey } = await newPlayerKey();
  const where = { tournamentId: id, name: { equals: parsed.data.name, mode: "insensitive" as const } };
  const { count } = t.teamSize > 1 && t.teamMode !== "SQUADS" ? await db.player.updateMany({ where, data: { playerKey } }) : await db.participant.updateMany({ where, data: { playerKey } });
  if (count === 0) return NextResponse.json({ error: "No player with that name" }, { status: 404 });
  return NextResponse.json({ key });
}
