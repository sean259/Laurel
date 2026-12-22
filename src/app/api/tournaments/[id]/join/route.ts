import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { hashKey, INVITE_PATTERN, KEY_PATTERN, newInviteCode, newPlayerKey } from "@/lib/player-key";
import { clientIp, isRateLimited, tooManyRequests } from "@/lib/rate-limit";
import { SIGNUP_CLOSED_MESSAGES, signupState } from "@/lib/signups";
import { MAX_SUBS, squadError } from "@/lib/squads";
import { joinSchema, joinSquadSchema } from "@/lib/validation";

/** The team's roles with one more member's role added (older teams may have fewer roles than members). */
const rolesWith = (team: { members: string[]; memberRoles: string[] }, role: string) => [...team.members.map((_, i) => team.memberRoles[i] ?? ""), role];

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
      roles: true,
      visibility: true,
      _count: { select: { players: true, participants: true } },
    },
  });
  // Private tournaments look the same as missing ones to everyone else.
  if (!t || t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const squads = t.teamSize > 1 && t.teamMode === "SQUADS";
  const teams = t.teamSize > 1 && !squads; // random teams: players join the pool
  const state = signupState(t, teams ? t._count.players : t._count.participants);
  const closed = () => NextResponse.json({ error: SIGNUP_CLOSED_MESSAGES[state as Exclude<typeof state, "open">] }, { status: 409 });

  // The key for reporting results; only its hash is stored. For a squad, the person signing it up
  // (the captain) holds it.
  const { key, hash: playerKey } = await newPlayerKey();
  const joined = (extra: Record<string, unknown> = {}) => NextResponse.json({ ok: true, key, ...extra }, { status: 201 });
  // Spots are full: new entries go on the waitlist and move in, oldest first, when a spot opens.
  const waiting = await db.waitlistEntry.findMany({ where: { tournamentId: id }, select: { name: true, members: true } });
  const waitingNames = new Set(waiting.flatMap((w) => [w.name, ...w.members]).map((n) => n.toLowerCase()));
  const waitlist = async (entry: { name: string; members?: string[]; memberRoles?: string[] }) => {
    await db.waitlistEntry.create({ data: { ...entry, playerKey, tournamentId: id } });
    await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
    return joined({ waitlisted: waiting.length + 1 });
  };

  if (squads) {
    const sq = joinSquadSchema.safeParse(body);
    if (!sq.success) return NextResponse.json({ error: sq.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    const data = sq.data;
    // Roles must be ones this tournament offers ("" = none).
    const offered = new Set(t.roles.map((r) => r.toLowerCase()));
    const fixRole = (r: string | undefined) => t.roles.find((x) => x.toLowerCase() === (r ?? "").trim().toLowerCase()) ?? "";
    const asked = "team" in data ? (data.roles ?? []) : [data.role ?? ""];
    const unknown = asked.find((r) => r.trim() && !offered.has(r.trim().toLowerCase()));
    if (unknown) return NextResponse.json({ error: `“${unknown}” isn't one of this tournament's roles.` }, { status: 400 });
    // Spot limits count teams, so a full tournament still lets people join a team or wait as free
    // agents (who can fill teams that are short).
    if (state !== "open" && state !== "full") return closed();

    const [others, singles] = await Promise.all([
      db.participant.findMany({ where: { tournamentId: id }, select: { id: true, name: true, members: true, memberRoles: true, inviteCode: true } }),
      db.player.findMany({ where: { tournamentId: id }, select: { name: true } }),
    ]);
    const taken = new Set([...others.flatMap((o) => o.members), ...singles.map((p) => p.name), ...waitingNames].map((n) => n.toLowerCase()));
    const nameTaken = (n: string) =>
      NextResponse.json({ error: `“${n}” has already signed up, on a team or as a free agent. Try adding a last initial.` }, { status: 409 });
    // Joins change rosters without changing counts; bump updatedAt so open pages refresh.
    const touch = () => db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });

    if ("invite" in data) {
      const team = INVITE_PATTERN.test(data.invite) ? others.find((o) => o.inviteCode === data.invite) : undefined;
      if (!team) return NextResponse.json({ error: "This team invite link doesn't work any more. Ask your captain for a new one." }, { status: 404 });
      if (team.members.length >= t.teamSize + MAX_SUBS) {
        return NextResponse.json({ error: `${team.name} is full (${t.teamSize} players and ${MAX_SUBS} subs).` }, { status: 409 });
      }
      if (taken.has(data.name.toLowerCase())) {
        // A free agent joining a team from its link keeps their sign-up (and key): they just move onto the roster.
        const me = data.key && KEY_PATTERN.test(data.key) ? await db.player.findFirst({ where: { tournamentId: id, playerKey: await hashKey(data.key) } }) : null;
        const onATeam = others.some((o) => o.members.some((m) => m.toLowerCase() === data.name.toLowerCase()));
        if (!me || me.name.toLowerCase() !== data.name.toLowerCase() || onATeam) return nameTaken(data.name);
        await db.participant.update({ where: { id: team.id }, data: { members: { push: me.name }, memberRoles: rolesWith(team, fixRole(data.role) || (me.role ?? "")) } });
        await touch();
        return NextResponse.json({ ok: true, key: data.key, team: team.name }, { status: 201 });
      }
      await db.$transaction([
        db.player.create({ data: { name: data.name, playerKey, role: fixRole(data.role) || null, tournamentId: id } }),
        db.participant.update({ where: { id: team.id }, data: { members: { push: data.name }, memberRoles: rolesWith(team, fixRole(data.role)) } }),
      ]);
      await touch();
      return joined({ team: team.name });
    }

    if ("freeAgent" in data) {
      if (taken.has(data.name.toLowerCase())) return nameTaken(data.name);
      await db.player.create({ data: { name: data.name, playerKey, role: fixRole(data.role) || null, tournamentId: id } });
      return joined();
    }

    const squad = { name: data.team, members: data.members, roles: data.members.map((_, i) => fixRole(data.roles?.[i])) };
    const problem = squadError(squad, t.teamSize);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (others.some((o) => o.name.toLowerCase() === squad.name.toLowerCase()) || waiting.some((w) => w.name.toLowerCase() === squad.name.toLowerCase())) {
      return NextResponse.json({ error: `A team called “${squad.name}” has already signed up. Pick another name.` }, { status: 409 });
    }
    const clash = squad.members.find((m) => taken.has(m.toLowerCase()));
    if (clash) {
      const agent = singles.some((p) => p.name.toLowerCase() === clash.toLowerCase()) && !others.some((o) => o.members.some((m) => m.toLowerCase() === clash.toLowerCase()));
      return NextResponse.json(
        { error: agent ? `${clash} signed up as a free agent. Leave them out and send them your team link instead.` : `${clash} is already on another team.` },
        { status: 409 },
      );
    }
    if (state === "full") return waitlist({ name: squad.name, members: squad.members, memberRoles: squad.roles });
    const inviteCode = newInviteCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const last = await db.participant.aggregate({ where: { tournamentId: id }, _max: { seed: true } });
      try {
        await db.participant.create({ data: { name: squad.name, members: squad.members, memberRoles: squad.roles, playerKey, inviteCode, seed: (last._max.seed ?? 0) + 1, tournamentId: id } });
        return joined({ invite: inviteCode, short: Math.max(0, t.teamSize - squad.members.length) });
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      }
    }
    return NextResponse.json({ error: "Lots of teams are signing up right now. Try again." }, { status: 503 });
  }

  if (state !== "open" && state !== "full") return closed();

  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name } = parsed.data;
  // Random teams with roles: the player's preferred role, used to balance the teams when mixed.
  const role = teams ? (t.roles.find((r) => r.toLowerCase() === (parsed.data.role ?? "").trim().toLowerCase()) ?? null) : null;
  if (teams && parsed.data.role?.trim() && !role) return NextResponse.json({ error: `“${parsed.data.role}” isn't one of this tournament's roles.` }, { status: 400 });

  const where = { tournamentId: id, name: { equals: name, mode: "insensitive" as const } };
  const taken = teams ? await db.player.count({ where }) : await db.participant.count({ where });
  if (taken || waitingNames.has(name.toLowerCase())) return NextResponse.json({ error: `“${name}” has already signed up. Try adding a last initial.` }, { status: 409 });
  if (state === "full") return waitlist({ name, memberRoles: role ? [role] : [] });

  if (teams) {
    // New player: any teams already mixed no longer include everyone, so they're cleared to re-mix.
    await db.$transaction([
      db.player.create({ data: { name, playerKey, role, tournamentId: id } }),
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
