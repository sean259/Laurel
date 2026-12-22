import { NextResponse } from "next/server";
import { sendAlert } from "@/lib/alerts";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Health check for an uptime monitor (e.g. UptimeRobot, free): 200 when the site and database
 * work, 503 when the database doesn't (which also sends an alert). Reveals nothing else.
 */
export async function GET() {
  const started = Date.now();
  try {
    await getDb().$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, ms: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    await sendAlert({ title: "Health check: the database isn't answering", detail: e instanceof Error ? e.message : String(e), path: "/api/health" });
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
