import { NextResponse } from "next/server";
import { currentUser } from "./auth/server";
import { getDb } from "./db";

/** The signed-in user's id, or null. */
export async function currentUserId(): Promise<string | null> {
  return (await currentUser())?.id ?? null;
}

/** The signed-in user's id and email (lowercase), or null. */
export async function currentAccount(): Promise<{ id: string; email: string } | null> {
  const u = await currentUser();
  return u ? { id: u.id, email: (u.email ?? "").toLowerCase() } : null;
}

/** "owner" made it; "helper" is a co-organizer (added by email); null = everyone else. */
export type Role = "owner" | "helper" | null;

/** The signed-in user's role in a tournament. */
export async function roleIn(t: { id: string; ownerId: string | null }, account: { id: string; email: string } | null): Promise<Role> {
  if (!account) return null;
  if (t.ownerId !== null && t.ownerId === account.id) return "owner";
  if (!account.email) return null;
  const helper = await getDb().tournamentHelper.findUnique({ where: { tournamentId_email: { tournamentId: t.id, email: account.email } }, select: { id: true } });
  return helper ? "helper" : null;
}

/**
 * Private tournaments are only visible to their organizers; public and unlisted ones to anyone
 * with the link. Pass the viewer's role (see roleIn).
 */
export const canView = (t: { visibility: string }, role: Role) => t.visibility !== "PRIVATE" || role !== null;

export const unauthorized =() => NextResponse.json({ error: "Sign in to do that" }, { status: 401 });
export const ownerOnly = () => NextResponse.json({ error: "Only the tournament's owner can do that" }, { status: 403 });
const forbidden = () => NextResponse.json({ error: "Only the organizer can manage this tournament" }, { status: 403 });
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/**
 * Check the signed-in user owns a tournament (looked up by tournament or match id).
 * Returns an error response to send back, or null if allowed.
 */
export async function denyUnlessOwner(ref: Ref): Promise<NextResponse | null> {
  return deny(ref, "owner");
}

/** Like denyUnlessOwner, but co-organizers are allowed too (running the event: scores, check-in...). */
export async function denyUnlessOrganizer(ref: Ref): Promise<NextResponse | null> {
  return deny(ref, "helper");
}

type Ref = { tournamentId: string } | { matchId: string } | { participantId: string };

async function deny(ref: Ref, least: "owner" | "helper"): Promise<NextResponse | null> {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const db = getDb();
  let tournamentId: string;
  if ("matchId" in ref) {
    const match = await db.match.findUnique({ where: { id: ref.matchId }, select: { tournamentId: true } });
    if (!match) return notFound();
    tournamentId = match.tournamentId;
  } else if ("participantId" in ref) {
    const p = await db.participant.findUnique({ where: { id: ref.participantId }, select: { tournamentId: true } });
    if (!p) return notFound();
    tournamentId = p.tournamentId;
  } else {
    tournamentId = ref.tournamentId;
  }
  const t = await db.tournament.findUnique({ where: { id: tournamentId }, select: { id: true, ownerId: true } });
  if (!t) return notFound();
  const role = await roleIn(t, account);
  if (role === "owner" || (role === "helper" && least === "helper")) return null;
  return role === "helper" ? ownerOnly() : forbidden();
}
