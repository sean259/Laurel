import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUserId, unauthorized } from "@/lib/access";
import { isRateLimited, tooManyRequests } from "@/lib/rate-limit";
import { nextName } from "@/lib/next-name";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({ teams: z.boolean().default(false) });

/**
 * Run it again (owner only): a new draft with the same settings, rules and prizes. With `teams`,
 * the entries come too (names, squads and roles; no sign-up keys, check-ins or results).
 */
export async function POST(req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (await isRateLimited("WRITE_LIMITER", userId)) return tooManyRequests();
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { id } = await params;
  const db = getDb();
  const t = await db.tournament.findUnique({
    where: { id },
    include: {
      participants: { orderBy: { seed: "asc" }, select: { name: true, members: true, memberRoles: true } },
      players: { orderBy: { createdAt: "asc" }, select: { name: true, role: true } },
    },
  });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (t.ownerId !== userId) return NextResponse.json({ error: "Only the organizer can manage this tournament" }, { status: 403 });

  const squads = t.teamSize > 1 && t.teamMode === "SQUADS";
  const pool = t.teamSize > 1 && !squads; // random teams: copy the players, not last time's mix
  const copy = parsed.data.teams;

  const created = await db.tournament.create({
    data: {
      name: nextName(t.name),
      game: t.game,
      format: t.format,
      teamSize: t.teamSize,
      teamMode: t.teamMode,
      bestOf: t.bestOf,
      finalsBestOf: t.finalsBestOf,
      groupCount: t.groupCount,
      advancePerGroup: t.advancePerGroup,
      thirdPlace: t.thirdPlace,
      roles: t.roles,
      rules: t.rules,
      prizes: t.prizes,
      entryFee: t.entryFee,
      accent: t.accent,
      // Same community, same channel.
      discordWebhook: t.discordWebhook,
      discordResults: t.discordResults,
      discordGames: t.discordGames,
      visibility: t.visibility,
      maxEntries: t.maxEntries,
      // Sign-ups start closed so the organizer can adjust things first (the old close time has passed anyway).
      registrationOpen: false,
      ownerId: userId,
      ...(copy &&
        (pool
          ? { players: { create: t.players.map((p) => ({ name: p.name })) } }
          : {
              participants: {
                create: t.participants.map((p, i) => ({
                  name: p.name,
                  seed: i + 1,
                  ...(squads && { members: p.members, memberRoles: p.memberRoles }),
                })),
              },
            })),
    },
    select: { id: true },
  });
  // The banner comes along too.
  const banner = await db.tournamentBanner.findUnique({ where: { tournamentId: id } });
  if (banner) {
    await db.$transaction([
      db.tournamentBanner.create({ data: { tournamentId: created.id, data: banner.data, type: banner.type } }),
      db.tournament.update({ where: { id: created.id }, data: { bannerAt: new Date() } }),
    ]);
  }
  return NextResponse.json({ id: created.id }, { status: 201 });
}
