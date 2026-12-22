import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";

const schema = z.object({ name: z.string().trim().min(1).max(100).nullable() });

/** Organizers: set (or clear) a finished team match's MVP, a player from either team. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const m = await db.match.findUnique({
    where: { id },
    select: { tournamentId: true, status: true, participant1Id: true, participant2Id: true, tournament: { select: { status: true } } },
  });
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (m.status !== "COMPLETED") return NextResponse.json({ error: "Pick the MVP once the match is finished" }, { status: 409 });
  const { name } = parsed.data;
  const teams = await db.participant.findMany({
    where: { id: { in: [m.participant1Id, m.participant2Id].filter((x): x is string => !!x) } },
    select: { members: true },
  });
  const roster = teams.flatMap((t) => t.members);
  const player = name === null ? null : roster.find((p) => p.toLowerCase() === name.toLowerCase());
  if (name !== null && !player) return NextResponse.json({ error: "The MVP has to be a player from one of the two teams" }, { status: 400 });
  await db.$transaction([
    db.match.update({ where: { id }, data: { mvp: player } }),
    // Live pages pick the change up (lib/version.ts). Finished tournaments aren't watched live, and
    // their updatedAt is the date on the results picture, so it's left alone.
    ...(m.tournament.status === "IN_PROGRESS" ? [db.tournament.update({ where: { id: m.tournamentId }, data: { updatedAt: new Date() } })] : []),
  ]);
  return NextResponse.json({ ok: true });
}
