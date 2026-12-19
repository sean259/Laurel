import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { newPlayerKey } from "@/lib/player-key";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";
import { SIGNUP_CLOSED_MESSAGES, signupState } from "@/lib/signups";
import { joinSchema } from "@/lib/validation";

// Public: anyone with the registration link can add themselves while sign-ups are open
// (switched on, before the close time, and with spots left).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (await isRateLimited("JOIN_LIMITER", clientIp(req))) return tooManyRequests();
  const db = getDb();
  const { id } = await params;
  const parsed = joinSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name } = parsed.data;

  const t = await db.tournament.findUnique({
    where: { id },
    select: {
      status: true,
      registrationOpen: true,
      maxEntries: true,
      registrationClosesAt: true,
      teamSize: true,
      visibility: true,
      _count: { select: { players: true, participants: true } },
    },
  });
  // Private tournaments look the same as missing ones to everyone else.
  if (!t || t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const teams = t.teamSize > 1;
  const state = signupState(t, teams ? t._count.players : t._count.participants);
  if (state !== "open") return NextResponse.json({ error: SIGNUP_CLOSED_MESSAGES[state] }, { status: 409 });

  const where = { tournamentId: id, name: { equals: name, mode: "insensitive" as const } };
  const taken = teams ? await db.player.count({ where }) : await db.participant.count({ where });
  if (taken) return NextResponse.json({ error: `“${name}” has already signed up. Try adding a last initial.` }, { status: 409 });

  // The player's secret key for reporting their own results; only its hash is stored.
  const { key, hash: playerKey } = await newPlayerKey();
  const joined = () => NextResponse.json({ ok: true, key }, { status: 201 });

  if (teams) {
    // New player: any teams already mixed no longer include everyone, so they're cleared to re-mix.
    await db.$transaction([
      db.player.create({ data: { name, playerKey, tournamentId: id } }),
      db.participant.deleteMany({ where: { tournamentId: id } }),
    ]);
    return joined();
  }

  // Solo: join the bottom of the seed list. Retry if two people grab the same seed at once.
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await db.participant.aggregate({ where: { tournamentId: id }, _max: { seed: true } });
    try {
      await db.participant.create({ data: { name, playerKey, seed: (last._max.seed ?? 0) + 1, tournamentId: id } });
      return joined();
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  return NextResponse.json({ error: "Lots of people are signing up right now. Try again." }, { status: 503 });
}
