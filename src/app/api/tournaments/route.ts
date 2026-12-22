import { NextResponse } from "next/server";
import { parsePoolLine, parseSquadLine } from "@/lib/squads";
import { getDb } from "@/lib/db";
import { createTournamentSchema } from "@/lib/validation";
import { currentUserId, unauthorized } from "@/lib/access";
import { isRateLimited, tooManyRequests } from "@/lib/rate-limit";

export async function GET() {
  const db = getDb();
  const tournaments = await db.tournament.findMany({
    where: { visibility: "PUBLIC" },
    orderBy: { createdAt: "desc" },
    take: 50,
    // Private to the owner: the Discord webhook would let anyone post in their channel.
    omit: { discordWebhook: true, ownerId: true },
  });
  return NextResponse.json(tournaments);
}

export async function POST(req: Request) {
  const ownerId = await currentUserId();
  if (!ownerId) return unauthorized();
  if (await isRateLimited("WRITE_LIMITER", ownerId)) return tooManyRequests();
  const db = getDb();
  const parsed = createTournamentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name, game, format, teamSize, teamMode, bestOf, finalsBestOf, groupCount, advancePerGroup, thirdPlace, roles, rules, prizes, entryFee, accent, registrationOpen, visibility, participants } = parsed.data;
  const squads = teamSize > 1 && teamMode === "SQUADS";
  const pool = teamSize > 1 && !squads; // random teams: players wait in the pool to be mixed

  const tournament = await db.tournament.create({
    data: {
      name,
      game,
      format,
      teamSize,
      teamMode,
      bestOf,
      finalsBestOf,
      groupCount,
      advancePerGroup,
      thirdPlace,
      roles: teamSize > 1 ? roles : [],
      rules: rules || null,
      prizes,
      entryFee: entryFee || null,
      accent: accent ?? null,
      registrationOpen,
      visibility,
      ownerId,
      // Solo: players are the bracket entries. Teams: players wait in the pool to be mixed.
      // Squads: each line is a team with its players.
      ...(squads
        ? { participants: { create: participants.map(parseSquadLine).map((s, i) => ({ name: s.name, members: s.members, memberRoles: s.roles ?? [], seed: i + 1 })) } }
        : pool
          ? { players: { create: participants.map((p) => parsePoolLine(p, roles)) } }
          : { participants: { create: participants.map((p, i) => ({ name: p, seed: i + 1 })) } }),
    },
  });

  return NextResponse.json({ id: tournament.id }, { status: 201 });
}
