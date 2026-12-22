import type { PrismaClient } from "@prisma/client";
import { announcementMessage, finalMessage, postLater, resultMessage, signupsOpenMessage, startedMessage } from "./discord";
import { formatLabel } from "./formats";
import { finalsMvp } from "./mvp";
import { siteOrigin } from "./origin";
import { computePlacements } from "./placements";
import { roundName } from "./round-name";

/**
 * Tournament events to post to the tournament's Discord channel, if it has one. Each loads what it
 * needs now (during the request) and sends after the response; none of them throw.
 */
const base = { discordWebhook: true, discordResults: true, name: true, id: true } as const;
const safe = async (f: () => Promise<void>) => {
  try {
    await f();
  } catch (e) {
    console.error("[discord]", e instanceof Error ? e.message : e);
  }
};

/** Before a result is saved: whether there's a channel to post to, and the state to compare with. */
export async function resultContext(db: PrismaClient, matchId: string) {
  const m = await db.match.findUnique({ where: { id: matchId }, select: { status: true, tournament: { select: { status: true, discordWebhook: true } } } });
  return m?.tournament.discordWebhook ? { matchDone: m.status === "COMPLETED", tournamentDone: m.tournament.status === "COMPLETED" } : null;
}

/**
 * A match result was saved: post it (marked as a correction if the match already had one), and the
 * final placements if this result is what finished the tournament.
 */
export const notifyResult = (db: PrismaClient, matchId: string, before: NonNullable<Awaited<ReturnType<typeof resultContext>>>) =>
  safe(async () => {
    const m = await db.match.findUnique({ where: { id: matchId }, select: { tournamentId: true } });
    if (!m) return;
    const t = await db.tournament.findUnique({
      where: { id: m.tournamentId },
      select: { ...base, status: true, format: true, teamSize: true, prizes: true, participants: { select: { id: true, name: true } }, matches: true },
    });
    if (!t?.discordWebhook) return;
    const url = `${await siteOrigin()}/tournaments/${t.id}`;
    const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
    const match = t.matches.find((x) => x.id === matchId);
    const result =
      t.discordResults && match && match.status === "COMPLETED" && match.participant1Id && match.participant2Id
        ? resultMessage({
            corrected: before.matchDone,
            name: t.name,
            url,
            round: roundName(match, t.matches, t.format),
            p1: names[match.participant1Id],
            p2: names[match.participant2Id],
            s1: match.score1,
            s2: match.score2,
            winner: match.winnerId === match.participant1Id ? "p1" : match.winnerId === match.participant2Id ? "p2" : null,
          })
        : null;
    const final =
      t.status === "COMPLETED" && !before.tournamentDone
        ? finalMessage({
            name: t.name,
            url,
            resultsUrl: `${url}/results`,
            mvp: t.teamSize > 1 ? finalsMvp(t.matches) : null,
            rows: computePlacements(t.format, t.participants.map((p) => p.id), t.matches).map((p) => ({
              label: p.label,
              names: p.participantIds.map((pid) => names[pid] ?? "?"),
              prize: t.prizes[p.from - 1] || null,
            })),
          })
        : null;
    postLater(t.discordWebhook, result, final);
  });

export const notifyStarted = (db: PrismaClient, id: string) =>
  safe(async () => {
    const t = await db.tournament.findUnique({ where: { id }, select: { ...base, format: true, teamSize: true, _count: { select: { participants: true } } } });
    if (!t?.discordWebhook) return;
    postLater(
      t.discordWebhook,
      startedMessage({ name: t.name, url: `${await siteOrigin()}/tournaments/${t.id}`, entries: t._count.participants, unit: t.teamSize > 1 ? "team" : "player", format: formatLabel(t.format) }),
    );
  });

export const notifySignupsOpen = (db: PrismaClient, id: string) =>
  safe(async () => {
    const t = await db.tournament.findUnique({
      where: { id },
      select: { ...base, visibility: true, maxEntries: true, registrationClosesAt: true, teamSize: true, teamMode: true, _count: { select: { participants: true, players: true } } },
    });
    if (!t?.discordWebhook || t.visibility === "PRIVATE") return;
    const url = `${await siteOrigin()}/tournaments/${t.id}`;
    const pool = t.teamSize > 1 && t.teamMode !== "SQUADS";
    const taken = pool ? t._count.players : t._count.participants;
    postLater(
      t.discordWebhook,
      signupsOpenMessage({
        name: t.name,
        url,
        joinUrl: `${url}/join`,
        spots: t.maxEntries !== null ? `${Math.max(0, t.maxEntries - taken)} of ${t.maxEntries} spots left` : null,
        // Discord shows <t:…> timestamps in each reader's own time zone.
        closes: t.registrationClosesAt ? `<t:${Math.floor(t.registrationClosesAt.getTime() / 1000)}:R>` : null,
      }),
    );
  });

export const notifyAnnouncement = (db: PrismaClient, id: string, text: string) =>
  safe(async () => {
    const t = await db.tournament.findUnique({ where: { id }, select: base });
    if (!t?.discordWebhook) return;
    postLater(t.discordWebhook, announcementMessage({ name: t.name, url: `${await siteOrigin()}/tournaments/${t.id}`, text }));
  });
