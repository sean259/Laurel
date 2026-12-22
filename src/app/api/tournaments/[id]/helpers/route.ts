import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAccount, denyUnlessOwner } from "@/lib/access";
import { getDb } from "@/lib/db";
import { MAX_HELPERS } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200) });

/** Owner: add a co-organizer by email. They get access as soon as they sign in with it. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const { email } = parsed.data;
  if (email === (await currentAccount())?.email) return NextResponse.json({ error: "That's you: you already run this tournament." }, { status: 400 });
  const db = getDb();
  if ((await db.tournamentHelper.count({ where: { tournamentId: id } })) >= MAX_HELPERS) {
    return NextResponse.json({ error: `A tournament can have up to ${MAX_HELPERS} co-organizers.` }, { status: 409 });
  }
  await db.tournamentHelper.upsert({ where: { tournamentId_email: { tournamentId: id, email } }, create: { tournamentId: id, email }, update: {} });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Owner: remove a co-organizer. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  await getDb().tournamentHelper.deleteMany({ where: { tournamentId: id, email: parsed.data.email } });
  return NextResponse.json({ ok: true });
}
