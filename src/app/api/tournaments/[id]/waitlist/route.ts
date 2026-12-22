import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";

const schema = z.object({ id: z.string().min(1).max(40) });

/** Organizers: take someone off the waitlist. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const { count } = await db.waitlistEntry.deleteMany({ where: { id: parsed.data.id, tournamentId: id } });
  if (count === 0) return NextResponse.json({ error: "They're no longer on the waitlist" }, { status: 404 });
  await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
