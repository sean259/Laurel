import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";

const schema = z.object({ order: z.array(z.string().min(1).max(40)).min(1).max(1000) });

/** Organizers, before the start: set the seed order (every entry's id, best seed first). */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { order } = parsed.data;
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { status: true, participants: { select: { id: true } } } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (t.status !== "DRAFT") return NextResponse.json({ error: "Seeds can't change once the tournament has started" }, { status: 409 });
  const ids = new Set(t.participants.map((p) => p.id));
  if (order.length !== ids.size || new Set(order).size !== order.length || order.some((o) => !ids.has(o))) {
    return NextResponse.json({ error: "Someone signed up or left meanwhile. Reload and try again." }, { status: 409 });
  }
  // Seeds are unique per tournament, so move everyone out of the way (negative) first.
  await db.$transaction([
    ...order.map((pid, i) => db.participant.update({ where: { id: pid }, data: { seed: -(i + 1) } })),
    ...order.map((pid, i) => db.participant.update({ where: { id: pid }, data: { seed: i + 1 } })),
    db.tournament.update({ where: { id }, data: { updatedAt: new Date() } }),
  ]);
  return NextResponse.json({ ok: true });
}
