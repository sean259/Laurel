/**
 * Error alerts to a Discord channel. Set the channel's webhook URL as the ALERT_WEBHOOK_URL secret
 * (`npx wrangler secret put ALERT_WEBHOOK_URL`); without it, alerts are only logged (Cloudflare's
 * Workers Logs keep those). Free, and Discord pushes them to your phone.
 *
 * Alerts are throttled so one broken page can't flood the channel: the same message at most once
 * every 10 minutes, and at most 20 alerts per 10 minutes overall (per server instance).
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const lastSent = new Map<string, number>();
let windowStart = 0;
let sentInWindow = 0;

/** Removes things that must never leave the server: connection strings, database hosts, emails, keys. */
export function scrub(text: string): string {
  return text
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[database url]")
    .replace(/[\w.-]+\.neon\.tech\S*/gi, "[database host]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/([?&]key=)[\w-]+/g, "$1[key]");
}

export type Alert = { title: string; detail?: string; path?: string };

/** Logs the problem and, if a webhook is set, posts it to Discord. Never throws. */
export async function sendAlert({ title, detail, path }: Alert): Promise<boolean> {
  const message = scrub([`**${title}**`, path && `Page: \`${path}\``, detail && "```\n" + detail.slice(0, 1200) + "\n```"].filter(Boolean).join("\n"));
  console.error(`[alert] ${message}`);
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url || !/^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\//.test(url)) return false;

  const now = Date.now();
  const key = `${title}|${path ?? ""}|${(detail ?? "").slice(0, 200)}`;
  if (now - (lastSent.get(key) ?? 0) < WINDOW_MS) return false;
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    sentInWindow = 0;
  }
  if (sentInWindow >= MAX_PER_WINDOW) return false;
  lastSent.set(key, now);
  sentInWindow++;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "Laurel alerts", content: message.slice(0, 1900), allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
