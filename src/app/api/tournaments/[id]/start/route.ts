import { notifyStarted } from "@/lib/discord-events";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { denyUnlessOrganizer } from "@/lib/access";
import { generateInitialMatches } from "@/lib/report";
import { groupsError } from "@/lib/groups";
import { shortTeams } from "@/lib/squads";
import { isSquads } from "@/lib/validation";

// Generates the bracket and moves the tournament from DRAFT to IN_PROGRESS.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = getDb();
  const { id } = await params;
  const denied = await denyUnlessOrganizer({ tournamentId: id });
  if (denied) return denied;
  const tournament = await db.tournament.findUnique({
    where: { id },
    include: { participants: { orderBy: { seed: "asc" } } },
  });

  if (!tournament) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (tournament.status !== "DRAFT") {
    return NextResponse.json({ error: "Tournament already started" }, { status: 409 });
  }
  if (tournament.participants.length < 2) {
    const error =
      tournament.teamSize < 2 ? "Need at least 2 players to start" : tournament.teamMode === "SQUADS" ? "Need at least 2 squads to start" : "Mix the players into teams first";
    return NextResponse.json({ error }, { status: 409 });
  }

  if (isSquads(tournament)) {
    const short = shortTeams(tournament.participants, tournament.teamSize);
    if (short.length > 0) {
      const list = short.map((s) => `${s.name} (${s.have} of ${tournament.teamSize})`).join(", ");
      return NextResponse.json({ error: `Every team needs ${tournament.teamSize} players first. Not full yet: ${list}.` }, { status: 409 });
    }
  }
  const { format, groupCount, advancePerGroup, thirdPlace } = tournament;
  if (format === "GROUPS") {
    const problem = groupsError(tournament.participants.length, groupCount, advancePerGroup);
    if (problem) return NextResponse.json({ error: `${problem} Change it in Edit.` }, { status: 409 });
  }
  const planned = generateInitialMatches(format, tournament.participants.map((p) => p.id), { groupCount, advancePerGroup, thirdPlace });

  await db.$transaction([
    db.match.createMany({ data: planned.map((m) => ({ ...m, tournamentId: id })) }),
    // Sign-ups close once the bracket exists.
    db.tournament.update({ where: { id }, data: { status: "IN_PROGRESS", registrationOpen: false, checkInOpen: false } }),
  ]);
  await notifyStarted(db, id);

  return NextResponse.json({ ok: true });
}
