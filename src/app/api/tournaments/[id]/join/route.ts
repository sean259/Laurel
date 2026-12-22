import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { newPlayerKey } from "@/lib/player-key";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";
import { SIGNUP_CLOSED_MESSAGES, signupState } from "@/lib/signups";
import { squadError } from "@/lib/squads";
import { joinSchema, joinSquadSchema } from "@/lib/validation";

// Public: anyone with the registration link can add themselves while sign-ups are open
// (switched on, before the close time, and with spots left).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (await isRateLimited("JOIN_LIMITER", clientIp(req))) return tooManyRequests();
  const db = getDb();
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const t = await db.tournament.findUnique({
    where: { id },
    select: {
      status: true,
      registrationOpen: true,
      maxEntries: true,
      registrationClosesAt: true,
      teamSize: true,
      teamMode: true,
      visibility: true,
      _count: { select: { players: true, participants: true } },
    },
  });
  // Private tournaments look the same as missing ones to everyone else.
  if (!t || t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const squads = t.teamSize > 1 && t.teamMode === "SQUADS";
  const teams = t.teamSize > 1 && !squads; // random teams: players join the pool
  const state = signupState(t, teams ? t._count.players : t._count.participants);
  if (state !== "open") return NextResponse.json({ error: SIGNUP_CLOSED_MESSAGES[state] }, { status: 409 });

  // The key for reporting results; only its hash is stored. For a squad, the person signing it up
  // (the captain) holds it.
  const { key, hash: playerKey } = await newPlayerKey();
  const joined = () => NextResponse.json({ ok: true, key }, { status: 201 });

  if (squads) {
    const sq = joinSquadSchema.safeParse(body);
    if (!sq.success) return NextResponse.json({ error: sq.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    const squad = { name: sq.data.team, members: sq.data.members };
    const problem = squadError(squad, t.teamSize);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const others = await db.participant.findMany({ where: { tournamentId: id }, select: { name: true, members: true } });
    if (others.some((o) => o.name.toLowerCase() === squad.name.toLowerCase())) {
      return NextResponse.json({ error: `A team called “${squad.name}” has already signed up. Pick another name.` }, { status: 409 });
    }
    const taken = new Set(others.flatMap((o) => o.members.map((m) => m.toLowerCase())));
    const clash = squad.members.find((m) => taken.has(m.toLowerCase()));
    if (clash) return NextResponse.json({ error: `${clash} is already on another team.` }, { status: 409 });
    for (let attempt = 0; attempt < 5; attempt++) {
      const last = await db.participant.aggregate({ where: { tournamentId: id }, _max: { seed: true } });
      try {
        await db.participant.create({ data: { ...squad, playerKey, seed: (last._max.seed ?? 0) + 1, tournamentId: id } });
        return joined();
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      }
    }
    return NextResponse.json({ error: "Lots of teams are signing up right now. Try again." }, { status: 503 });
  }

  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name } = parsed.data;

  const where = { tournamentId: id, name: { equals: name, mode: "insensitive" as const } };
  const taken = teams ? await db.player.count({ where }) : await db.participant.count({ where });
  if (taken) return NextResponse.json({ error: `“${name}” has already signed up. Try adding a last initial.` }, { status: 409 });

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
