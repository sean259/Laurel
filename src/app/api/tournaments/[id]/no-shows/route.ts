import { NextResponse } from "next/server";
import { denyUnlessOrganizer } from "@/lib/access";
import { removeNoShows } from "@/lib/check-in";
import { getDb } from "@/lib/db";
import { promoteWaitlist } from "@/lib/waitlist";

/**
 * Organizer: remove everyone who hasn't checked in (before the start). Solo and squad entries are
 * re-seeded in their current order; random-team pools lose their mixed teams, to be mixed again.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { status: true, teamSize: true, teamMode: true } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (t.status !== "DRAFT") return NextResponse.json({ error: "The tournament has already started" }, { status: 409 });
  const pool = t.teamSize > 1 && t.teamMode !== "SQUADS";

  const removed = await db.$transaction((tx) => removeNoShows(tx, id, pool));
  await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
  // Spots freed by no-shows go to the waitlist, oldest first (they haven't checked in yet).
  const movedIn = await promoteWaitlist(db, id);
  return NextResponse.json({ ok: true, removed, movedIn });
}
