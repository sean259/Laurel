import type { PrismaClient } from "@prisma/client";
import { closingSoonMessage, postToDiscord, upcomingMessage } from "./discord";
import { roundName } from "./round-name";

/**
 * Discord reminders, run every 15 minutes by the scheduled worker (custom-worker.ts →
 * /api/cron/reminders). Only tournaments with a Discord channel get them, each one once:
 *   - sign-ups closing within 2 hours
 *   - scheduled matches starting within 30 minutes (one message per tournament)
 * Moving a time to later posts a new reminder for the new time.
 */
export const CLOSE_WINDOW_MS = 2 * 60 * 60 * 1000;
export const MATCH_WINDOW_MS = 30 * 60 * 1000;
const BATCH = 25;

export async function sendReminders(db: PrismaClient, origin: string, now = new Date()) {
  const sent = { closing: 0, upcoming: 0, failed: 0 };

  // Sign-ups closing soon.
  const closing = await db.tournament.findMany({
    where: {
      discordWebhook: { not: null },
      status: "DRAFT",
      registrationOpen: true,
      visibility: { not: "PRIVATE" },
      registrationClosesAt: { gt: now, lte: new Date(now.getTime() + CLOSE_WINDOW_MS) },
    },
    select: { id: true, name: true, discordWebhook: true, registrationClosesAt: true, closeReminderFor: true, maxEntries: true, teamSize: true, teamMode: true, _count: { select: { participants: true, players: true } } },
    take: BATCH,
  });
  for (const t of closing) {
    if (t.closeReminderFor?.getTime() === t.registrationClosesAt!.getTime()) continue;
    const pool = t.teamSize > 1 && t.teamMode !== "SQUADS";
    const signedUp = pool ? t._count.players : t._count.participants;
    const url = `${origin}/tournaments/${t.id}`;
    const ok = await postToDiscord(
      t.discordWebhook!,
      closingSoonMessage({
        name: t.name,
        url,
        joinUrl: `${url}/join`,
        closesAt: t.registrationClosesAt!,
        spotsLeft: t.maxEntries !== null ? Math.max(0, t.maxEntries - signedUp) : null,
        signedUp,
        unit: t.teamSize > 1 && !pool ? "team" : "player",
      }),
    );
    // Marked even if Discord refused, so a deleted webhook isn't retried every 15 minutes.
    await db.tournament.update({ where: { id: t.id }, data: { closeReminderFor: t.registrationClosesAt } });
    if (ok) sent.closing++;
    else sent.failed++;
  }

  // Scheduled matches coming up.
  const soon = await db.match.findMany({
    where: {
      status: "READY",
      bye: false,
      scheduledAt: { gt: now, lte: new Date(now.getTime() + MATCH_WINDOW_MS) },
      tournament: { status: "IN_PROGRESS", discordWebhook: { not: null } },
    },
    select: { id: true, tournamentId: true, scheduledAt: true, remindedFor: true },
    orderBy: { scheduledAt: "asc" },
    take: BATCH * 4,
  });
  const due = soon.filter((m) => m.remindedFor?.getTime() !== m.scheduledAt!.getTime());
  for (const tid of [...new Set(due.map((m) => m.tournamentId))].slice(0, BATCH)) {
    const t = await db.tournament.findUnique({
      where: { id: tid },
      select: { id: true, name: true, format: true, discordWebhook: true, participants: { select: { id: true, name: true } }, matches: true },
    });
    if (!t?.discordWebhook) continue;
    const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
    const mine = due.filter((m) => m.tournamentId === tid).map((d) => t.matches.find((m) => m.id === d.id)!).filter(Boolean);
    const ok = await postToDiscord(
      t.discordWebhook,
      upcomingMessage({
        name: t.name,
        url: `${origin}/tournaments/${t.id}`,
        matches: mine.map((m) => ({ at: m.scheduledAt!, p1: names[m.participant1Id!] ?? "TBD", p2: names[m.participant2Id!] ?? "TBD", round: roundName(m, t.matches, t.format), place: m.location })),
      }),
    );
    for (const m of mine) await db.match.update({ where: { id: m.id }, data: { remindedFor: m.scheduledAt } });
    if (ok) sent.upcoming++;
    else sent.failed++;
  }
  return sent;
}
