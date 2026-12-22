import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { PRIVATE_SIGNUPS_ERROR, updateTournamentSchema } from "@/lib/validation";
import { denyUnlessOwner } from "@/lib/access";

type Ctx = { params: Promise<{ id: string }> };

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

// Edit name/game/registration any time; format, team size and the player list only while in DRAFT.
// Once started, `participants` may still be sent to rename entries (same count, seed order).
export async function PATCH(req: Request, { params }: Ctx) {
  const db = getDb();
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const parsed = updateTournamentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name, game, format, teamSize, bestOf, finalsBestOf, registrationOpen, visibility, maxEntries, registrationClosesAt, participants, previousParticipants } =
    parsed.data;
  const closesAt = registrationClosesAt ? new Date(registrationClosesAt) : registrationClosesAt; // Date, null (clear) or undefined
  if (closesAt && closesAt <= new Date()) {
    return NextResponse.json({ error: "Pick a closing time in the future" }, { status: 400 });
  }

  const tournament = await db.tournament.findUnique({
    where: { id },
    include: {
      participants: { orderBy: { seed: "asc" } },
      players: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!tournament) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const draft = tournament.status === "DRAFT";
  const currentList = (draft && tournament.teamSize > 1 ? tournament.players : tournament.participants).map((p) => p.name);
  if (participants && previousParticipants && !sameList(previousParticipants, currentList)) {
    return NextResponse.json(
      { error: "The player list changed while you were editing (someone may have signed up). Reload the page and try again." },
      { status: 409 },
    );
  }
  // Private tournaments have no sign-up link: opening sign-ups on one is refused, and making
  // a tournament private closes its sign-ups.
  const nowPrivate = (visibility ?? tournament.visibility) === "PRIVATE";
  if (nowPrivate && registrationOpen) {
    return NextResponse.json({ error: PRIVATE_SIGNUPS_ERROR }, { status: 409 });
  }
  // Reopening sign-ups after the close time passed would close again at once, so the old time is cleared.
  const staleClose =
    registrationOpen === true &&
    closesAt === undefined &&
    tournament.registrationClosesAt !== null &&
    tournament.registrationClosesAt <= new Date();
  if (format && format !== tournament.format && !draft) {
    return NextResponse.json({ error: "Reset the tournament to draft to change the format" }, { status: 409 });
  }
  if (teamSize && teamSize !== tournament.teamSize && !draft) {
    return NextResponse.json({ error: "Reset the tournament to draft to change the team size" }, { status: 409 });
  }
  if (participants && !draft && participants.length !== tournament.participants.length) {
    return NextResponse.json(
      { error: "Players can only be added or removed while the tournament is a draft" },
      { status: 409 },
    );
  }

  await db.$transaction(async (tx) => {
    await tx.tournament.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(game !== undefined && { game: game || null }),
        ...(registrationOpen !== undefined && { registrationOpen }),
        // Match length can change at any time; it applies to scores entered from then on.
        ...(bestOf !== undefined && { bestOf }),
        ...(finalsBestOf !== undefined && { finalsBestOf }),
        ...(visibility !== undefined && { visibility }),
        ...(maxEntries !== undefined && { maxEntries }),
        ...(closesAt !== undefined && { registrationClosesAt: closesAt }),
        ...(staleClose && { registrationClosesAt: null }),
        ...(nowPrivate && { registrationOpen: false }),
        ...(draft && format && { format }),
        ...(draft && teamSize && { teamSize }),
      },
    });

    if (draft) {
      // The "player list" is the bracket entries for solo, or the pool to mix for teams.
      const wasTeams = tournament.teamSize > 1;
      const nowTeams = (teamSize ?? tournament.teamSize) > 1;
      const current = (wasTeams ? tournament.players : tournament.participants).map((p) => p.name);
      const list = participants ?? current;
      const sizeUnchanged = teamSize === undefined || teamSize === tournament.teamSize;
      if (sizeUnchanged && sameList(list, current)) return; // keep any mixed teams

      // No matches yet, so everything can simply be replaced. Any mixed teams are now stale.
      // Players who signed up themselves keep their reporting key (matched by name).
      const keys = new Map(
        [...tournament.players, ...tournament.participants].flatMap((p) => (p.playerKey ? [[p.name.toLowerCase(), p.playerKey] as const] : [])),
      );
      const keyOf = (name: string) => keys.get(name.toLowerCase()) ?? null;
      await tx.participant.deleteMany({ where: { tournamentId: id } });
      await tx.player.deleteMany({ where: { tournamentId: id } });
      if (nowTeams) {
        await tx.player.createMany({ data: list.map((p) => ({ name: p, playerKey: keyOf(p), tournamentId: id })) });
      } else {
        await tx.participant.createMany({
          data: list.map((p, i) => ({ name: p, playerKey: keyOf(p), seed: i + 1, tournamentId: id })),
        });
      }
    } else if (participants) {
      // Started: rename in place so match references stay valid.
      for (const [i, p] of tournament.participants.entries()) {
        if (p.name !== participants[i]) {
          await tx.participant.update({ where: { id: p.id }, data: { name: participants[i] } });
        }
      }
    }
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const db = getDb();
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  // Participants, players and matches are removed by the cascade in the schema.
  const { count } = await db.tournament.deleteMany({ where: { id } });
  if (count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
