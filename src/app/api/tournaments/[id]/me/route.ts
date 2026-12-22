import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { ensureInviteCode, hashKey, identify, KEY_PATTERN, type Identity } from "@/lib/player-key";
import { waitlistPlace } from "@/lib/waitlist";
import { isSquads } from "@/lib/validation";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";

const schema = z.object({ keys: z.array(z.string().max(64)).min(1).max(10) });

// Public: which players the keys saved in this browser belong to, and which bracket entry each plays for.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (await isRateLimited("JOIN_LIMITER", clientIp(req))) return tooManyRequests();
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { visibility: true, status: true, teamSize: true, teamMode: true } });
  if (!t || t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const found = await Promise.all(parsed.data.keys.map(async (key) => ({ key, who: await identify(db, id, key) })));
  const players: (Identity & { key: string; invite?: string; freeAgent?: boolean; waitlisted?: number })[] = found.flatMap(({ key, who }) => (who ? [{ key, ...who }] : []));
  // Keys of people still on the waitlist (before the start).
  if (t.status === "DRAFT") {
    for (const { key, who } of found) {
      if (who || !KEY_PATTERN.test(key)) continue;
      const w = await waitlistPlace(db, id, await hashKey(key));
      if (w) players.push({ key, name: w.name, participantId: null, checkedIn: false, waitlisted: w.place });
    }
  }
  if (isSquads(t) && t.status === "DRAFT") {
    for (const p of players) {
      if (p.waitlisted) continue;
      if (p.participantId) p.invite = await ensureInviteCode(db, p.participantId);
      else p.freeAgent = true;
    }
  }
  return NextResponse.json({ players }, { headers: { "Cache-Control": "no-store" } });
}
