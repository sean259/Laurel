import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { promoteWaitlist } from "@/lib/waitlist";
import { notifySignupsOpen } from "@/lib/discord-events";
import { PRIVATE_SIGNUPS_ERROR, entriesError, isSquads, updateTournamentSchema } from "@/lib/validation";
import { parsePoolLine, parseSquadLine, poolLine, squadLine, squadOf } from "@/lib/squads";
import { denyUnlessOrganizer, denyUnlessOwner } from "@/lib/access";

/** What co-organizers may change from the tournament page (sign-ups and check-in); the rest is the owner's. */
const HELPER_FIELDS = new Set(["registrationOpen", "checkInOpen", "maxEntries", "registrationClosesAt"]);

type Ctx = { params: Promise<{ id: string }> };

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

// Edit name/game/registration any time; format, team size and the player list only while in DRAFT.
// Once started, `participants` may still be sent to rename entries (same count, seed order).
export async function PATCH(req: Request, { params }: Ctx) {
  const db = getDb();
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const helperOnly = body && typeof body === "object" && Object.keys(body).every((k) => HELPER_FIELDS.has(k));
  const denied = helperOnly ? await denyUnlessOrganizer({ tournamentId: id }) : await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const parsed = updateTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { name, game, format, teamSize, teamMode, bestOf, finalsBestOf, groupCount, advancePerGroup, thirdPlace, roles, rules, prizes, entryFee, accent, registrationOpen, checkInOpen, visibility, maxEntries, registrationClosesAt, participants, previousParticipants } =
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
  // The list as the editor showed it: random-team pool players, squads as "Team: A, B" lines, or names.
  const listOf = (t: typeof tournament) =>
    draft && isSquads(t)
      ? t.participants.map((p) => squadLine(squadOf(p)))
      : draft && t.teamSize > 1
        ? t.players.map((p) => poolLine(p))
        : t.participants.map((p) => p.name);
  const currentList = listOf(tournament);
  const nextSize = teamSize ?? tournament.teamSize;
  const nextMode = teamMode ?? tournament.teamMode;
  if (participants) {
    const problem = entriesError(participants, draft ? nextSize : 1, draft ? nextMode : "RANDOM");
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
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
  if (teamMode && teamMode !== tournament.teamMode && !draft) {
    return NextResponse.json({ error: "Reset the tournament to draft to change how teams are formed" }, { status: 409 });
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
        ...(draft && checkInOpen !== undefined && { checkInOpen }),
        // Match length can change at any time; it applies to scores entered from then on.
        ...(bestOf !== undefined && { bestOf }),
        ...(finalsBestOf !== undefined && { finalsBestOf }),
        // How the bracket is built: fixed once it exists.
        ...(draft && groupCount !== undefined && { groupCount }),
        ...(draft && advancePerGroup !== undefined && { advancePerGroup }),
        ...(draft && thirdPlace !== undefined && { thirdPlace }),
        ...(roles !== undefined && { roles }),
        // Rules and prizes can change at any time.
        ...(rules !== undefined && { rules: rules || null }),
        ...(prizes !== undefined && { prizes }),
        ...(entryFee !== undefined && { entryFee: entryFee || null }),
        ...(accent !== undefined && { accent }),
        ...(visibility !== undefined && { visibility }),
        ...(maxEntries !== undefined && { maxEntries }),
        ...(closesAt !== undefined && { registrationClosesAt: closesAt }),
        ...(staleClose && { registrationClosesAt: null }),
        ...(nowPrivate && { registrationOpen: false }),
        ...(draft && format && { format }),
        ...(draft && teamSize && { teamSize }),
        ...(draft && teamMode && { teamMode }),
      },
    });

    if (draft) {
      // The "player list" is the bracket entries for solo, or the pool to mix for teams.
      const nowPool = nextSize > 1 && nextMode !== "SQUADS"; // random teams: players wait in the pool
      const nowSquads = nextSize > 1 && nextMode === "SQUADS";
      const list = participants ?? currentList;
      const kindUnchanged = nextSize === tournament.teamSize && nextMode === tournament.teamMode;
      if (kindUnchanged && sameList(list, currentList)) return; // keep any mixed teams
      // Switching between kinds without a new list would misread the old one, so start empty.
      if (!kindUnchanged && !participants && (isSquads(tournament) || nowSquads)) list.length = 0;

      // No matches yet, so everything can simply be replaced. Any mixed teams are now stale.
      // Players who signed up themselves keep their reporting key (matched by name).
      const keys = new Map(
        [...tournament.players, ...tournament.participants].flatMap((p) => (p.playerKey ? [[p.name.toLowerCase(), p.playerKey] as const] : [])),
      );
      const keyOf = (name: string) => keys.get(name.toLowerCase()) ?? null;
      // Check-ins are kept the same way.
      const here = new Set([...tournament.players, ...tournament.participants].filter((p) => p.checkedIn).map((p) => p.name.toLowerCase()));
      const inOf = (name: string) => here.has(name.toLowerCase());
      // ...and who has paid.
      const paidSet = new Set([...tournament.players, ...tournament.participants].filter((p) => p.paid).map((p) => p.name.toLowerCase()));
      const paidOf = (name: string) => paidSet.has(name.toLowerCase());
      // Squads keep their team invite links (matched by team name).
      const invites = new Map(tournament.participants.flatMap((p) => (p.inviteCode ? [[p.name.toLowerCase(), p.inviteCode] as const] : [])));
      const teamKeys = new Map(tournament.participants.flatMap((p) => (p.playerKey ? [[p.name.toLowerCase(), p.playerKey] as const] : [])));
      await tx.participant.deleteMany({ where: { tournamentId: id } });
      // Staying a squad tournament: people who signed up on their own (teammates from invite links,
      // free agents) stay. Their name on a roster is what puts them on a team.
      if (!(nowSquads && isSquads(tournament))) await tx.player.deleteMany({ where: { tournamentId: id } });
      if (nowSquads) {
        // The captain's key (on the team) is kept when the team name is unchanged.
        await tx.participant.createMany({
          data: list.map(parseSquadLine).map((s, i) => ({
            name: s.name,
            members: s.members,
            memberRoles: s.roles ?? [],
            playerKey: teamKeys.get(s.name.toLowerCase()) ?? null,
            inviteCode: invites.get(s.name.toLowerCase()) ?? null,
            checkedIn: inOf(s.name),
            paid: paidOf(s.name),
            seed: i + 1,
            tournamentId: id,
          })),
        });
      } else if (nowPool) {
        await tx.player.createMany({ data: list
            .map((line) => parsePoolLine(line, roles ?? tournament.roles))
            .map((p) => ({ name: p.name, role: p.role, playerKey: keyOf(p.name), checkedIn: inOf(p.name), paid: paidOf(p.name), tournamentId: id })) });
      } else {
        await tx.participant.createMany({
          data: list.map((p, i) => ({ name: p, playerKey: keyOf(p), checkedIn: inOf(p), paid: paidOf(p), seed: i + 1, tournamentId: id })),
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

  // Removing entries or raising the limit can open spots: fill them from the waitlist.
  if (draft) await promoteWaitlist(db, id);
  // Sign-ups just opened: tell the tournament's Discord channel.
  if (registrationOpen === true && !tournament.registrationOpen && !nowPrivate) await notifySignupsOpen(db, id);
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
