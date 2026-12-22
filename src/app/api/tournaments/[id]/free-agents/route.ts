import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOrganizer } from "@/lib/access";
import { getDb } from "@/lib/db";
import { newInviteCode } from "@/lib/player-key";
import { freeAgents, MAX_SUBS, teamsFromAgents } from "@/lib/squads";
import { isSquads } from "@/lib/validation";

const schema = z.union([
  // Put one free agent on a team.
  z.object({ name: z.string().trim().min(1).max(60), team: z.string().trim().min(1).max(60) }),
  // Make as many full teams as possible from the free agents.
  z.object({ makeTeams: z.literal(true) }),
]);

/** Organizer, squads, before the start: place free agents into teams. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({
    where: { id },
    include: { participants: { orderBy: { seed: "asc" } }, players: { orderBy: { createdAt: "asc" } } },
  });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isSquads(t) || t.status !== "DRAFT") return NextResponse.json({ error: "Free agents can only be placed before a squad tournament starts" }, { status: 409 });
  const agents = freeAgents(t.players, t.participants);

  if ("makeTeams" in parsed.data) {
    const { teams } = teamsFromAgents(agents.map((a) => a.name), t.teamSize, t.participants.map((p) => p.name));
    if (teams.length === 0) return NextResponse.json({ error: `Need ${t.teamSize} free agents to make a team (there are ${agents.length}).` }, { status: 409 });
    if (t.maxEntries !== null && t.participants.length + teams.length > t.maxEntries) {
      return NextResponse.json({ error: `That would go past your limit of ${t.maxEntries} teams. Raise the spot limit first.` }, { status: 409 });
    }
    const top = t.participants.at(-1)?.seed ?? 0;
    const roleOf = new Map(agents.map((a) => [a.name, a.role ?? ""]));
    await db.participant.createMany({
      data: teams.map((s, i) => ({
        name: s.name,
        members: s.members,
        memberRoles: s.members.map((m) => roleOf.get(m) ?? ""),
        inviteCode: newInviteCode(),
        seed: top + i + 1,
        tournamentId: id,
      })),
    });
    await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
    return NextResponse.json({ ok: true, made: teams.length });
  }

  const { name, team } = parsed.data;
  const agent = agents.find((a) => a.name.toLowerCase() === name.toLowerCase());
  if (!agent) return NextResponse.json({ error: `${name} isn't a free agent any more.` }, { status: 409 });
  const target = t.participants.find((p) => p.name.toLowerCase() === team.toLowerCase());
  if (!target) return NextResponse.json({ error: "That team doesn't exist any more." }, { status: 404 });
  if (target.members.length >= t.teamSize + MAX_SUBS) return NextResponse.json({ error: `${target.name} is full.` }, { status: 409 });
  await db.participant.update({
    where: { id: target.id },
    data: { members: { push: agent.name }, memberRoles: [...target.members.map((_, i) => target.memberRoles[i] ?? ""), agent.role ?? ""] },
  });
  await db.tournament.update({ where: { id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}

/** Organizer: remove a free agent's sign-up. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const parsed = z.object({ name: z.string().trim().min(1).max(60) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, include: { participants: true, players: true } });
  if (!t || t.status !== "DRAFT") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const agent = freeAgents(t.players, t.participants).find((a) => a.name.toLowerCase() === parsed.data.name.toLowerCase());
  if (!agent) return NextResponse.json({ error: "Not a free agent" }, { status: 404 });
  await db.player.delete({ where: { id: agent.id } });
  return NextResponse.json({ ok: true });
}
