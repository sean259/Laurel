import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";

const schema = z.object({
  scheduledAt: z.string().datetime({ offset: true, message: "Enter a valid date and time" }).nullable(),
  location: z.string().trim().max(80, "Keep the place under 80 characters").nullable(),
});

// Organizer: set or clear when and where a match is played.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ matchId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const db = getDb();
  const match = await db.match.update({
    where: { id },
    data: { scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null, location: parsed.data.location || null },
    select: { tournamentId: true },
  });
  // Bump updatedAt so open pages pick the change up (see lib/version.ts).
  await db.tournament.update({ where: { id: match.tournamentId }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
