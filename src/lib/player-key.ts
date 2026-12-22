import type { PrismaClient } from "@prisma/client";

/**
 * Player keys let someone who signed up report their own match results without an account.
 * The player gets a random key once (kept in their browser and in a personal link); the database
 * stores only its SHA-256, so a database leak doesn't hand out working keys.
 */

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function hashKey(key: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
}

/** A new key (24 random bytes, URL-safe) and the hash to store. */
export async function newPlayerKey(): Promise<{ key: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const key = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { key, hash: await hashKey(key) };
}

export const KEY_PATTERN = /^[A-Za-z0-9_-]{32}$/;

export type Identity = { name: string; participantId: string | null; checkedIn: boolean };

/**
 * Who a key belongs to in a tournament: the player's name and the bracket entry they play for
 * (their own, or for team tournaments the team listing their name). participantId is null before
 * teams are mixed. Returns null for an unknown key.
 */
export async function identify(db: PrismaClient, tournamentId: string, key: string): Promise<Identity | null> {
  if (!KEY_PATTERN.test(key)) return null;
  const playerKey = await hashKey(key);
  const solo = await db.participant.findFirst({ where: { tournamentId, playerKey }, select: { id: true, name: true, checkedIn: true } });
  if (solo) return { name: solo.name, participantId: solo.id, checkedIn: solo.checkedIn };
  const player = await db.player.findFirst({ where: { tournamentId, playerKey }, select: { name: true, checkedIn: true } });
  if (!player) return null;
  const teams = await db.participant.findMany({ where: { tournamentId }, select: { id: true, members: true } });
  const lower = player.name.toLowerCase();
  const team = teams.find((t) => t.members.some((m) => m.toLowerCase() === lower));
  return { name: player.name, participantId: team?.id ?? null, checkedIn: player.checkedIn };
}
