import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sendReminders } from "@/lib/reminders";
import { siteOrigin } from "@/lib/origin";

/**
 * Run by the scheduled worker every 15 minutes (custom-worker.ts), with the CRON_SECRET secret.
 * Anyone else gets a 404, so the route looks like it isn't there.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new NextResponse(null, { status: 404 });
  const sent = await sendReminders(getDb(), await siteOrigin());
  return NextResponse.json({ ok: true, ...sent });
}
