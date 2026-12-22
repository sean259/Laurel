import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";
import { notifyAnnouncement } from "@/lib/discord-events";
import { ANNOUNCEMENT_MAX } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  text: z.string().trim().min(1, "Write something to announce").max(ANNOUNCEMENT_MAX, `Announcements can be up to ${ANNOUNCEMENT_MAX} characters`),
});

/** Organizers: post (or replace) the pinned announcement. Open pages pick it up on their next refresh. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const db = getDb();
  await db.tournament.update({ where: { id }, data: { announcement: parsed.data.text, announcementAt: new Date() } });
  await notifyAnnouncement(db, id, parsed.data.text);
  return NextResponse.json({ ok: true });
}

/** Organizers: take the announcement down. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  await getDb().tournament.update({ where: { id }, data: { announcement: null, announcementAt: null } });
  return NextResponse.json({ ok: true });
}
