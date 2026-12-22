import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessOwner } from "@/lib/access";
import { getDb } from "@/lib/db";
import { connectedMessage, DISCORD_WEBHOOK, postToDiscord } from "@/lib/discord";
import { siteOrigin } from "@/lib/origin";
import { isRateLimited, tooManyRequests } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  url: z.string().trim().regex(DISCORD_WEBHOOK, "That isn't a Discord webhook link. Copy it from Server settings → Integrations → Webhooks.").optional(),
  results: z.boolean().optional(),
  games: z.boolean().optional(),
});

/**
 * Owner only: connect a Discord channel (its webhook link), or change whether every match result
 * is posted. A new link is checked by posting a "connected" message, so a typo shows up at once.
 * The link itself is never sent back to browsers.
 */
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  const { url, results, games } = parsed.data;
  const db = getDb();
  const t = await db.tournament.findUniqueOrThrow({ where: { id }, select: { name: true, discordWebhook: true } });
  if (url && url !== t.discordWebhook) {
    if (await isRateLimited("WRITE_LIMITER", `discord:${id}`)) return tooManyRequests();
    const ok = await postToDiscord(url, connectedMessage({ name: t.name, url: `${await siteOrigin()}/tournaments/${id}` }));
    if (!ok) return NextResponse.json({ error: "Discord didn't accept that link. Check it's the full webhook link and the webhook wasn't deleted." }, { status: 400 });
  }
  await db.tournament.update({ where: { id }, data: { ...(url && { discordWebhook: url }), ...(results !== undefined && { discordResults: results }), ...(games !== undefined && { discordGames: games }) } });
  return NextResponse.json({ ok: true });
}

/** Owner only: post a test message to the connected channel. */
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  if (await isRateLimited("WRITE_LIMITER", `discord:${id}`)) return tooManyRequests();
  const t = await getDb().tournament.findUniqueOrThrow({ where: { id }, select: { name: true, discordWebhook: true } });
  if (!t.discordWebhook) return NextResponse.json({ error: "Connect a Discord channel first" }, { status: 409 });
  const ok = await postToDiscord(t.discordWebhook, connectedMessage({ name: t.name, url: `${await siteOrigin()}/tournaments/${id}` }));
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Discord didn't accept the message. The webhook may have been deleted; connect it again." }, { status: 502 });
}

/** Owner only: disconnect the channel. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  await getDb().tournament.update({ where: { id }, data: { discordWebhook: null } });
  return NextResponse.json({ ok: true });
}
