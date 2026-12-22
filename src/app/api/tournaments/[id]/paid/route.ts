import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";

const schema = z.object({ name: z.string().trim().min(1).max(100), paid: z.boolean() });

/**
 * Organizers: tick (or untick) an entry fee as paid, by name: the team for squads and solo
 * entries, the player for random teams. Only organizers ever see who has paid.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { teamSize: true, teamMode: true } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const pool = t.teamSize > 1 && t.teamMode !== "SQUADS";
  const where = { tournamentId: id, name: { equals: parsed.data.name, mode: "insensitive" as const } };
  const data = { paid: parsed.data.paid };
  const { count } = pool ? await db.player.updateMany({ where, data }) : await db.participant.updateMany({ where, data });
  if (count === 0) return NextResponse.json({ error: "No one with that name" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
