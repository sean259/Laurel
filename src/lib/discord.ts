import { after } from "next/server";

/**
 * Posting tournament news to a Discord channel through a webhook the owner pastes in (Server
 * settings → Integrations → Webhooks). Messages are sent after the response, so a slow or broken
 * webhook never holds up entering scores. Mentions are switched off, so no message can ping
 * @everyone even if a name or announcement contains it.
 */
export const DISCORD_WEBHOOK = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,30}\/[\w-]{20,120}$/;

export type DiscordMessage = { content?: string; embeds?: DiscordEmbed[] };
type DiscordEmbed = { title?: string; url?: string; description?: string; color?: number; fields?: { name: string; value: string; inline?: boolean }[]; footer?: { text: string } };

const GOLD = 0xf5b82e;
const RED = 0xdc2626;
const GREEN = 0x16a34a;
const BLUE = 0x3b82f6;

/** Discord markdown would bold or link parts of names like "*Ana*" or "[x](y)". */
export const esc = (s: string) => s.replace(/([\\*_~`|>[\]()#-])/g, "\\$1").replace(/@/g, "@\u200b");
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Sends one message. Never throws; false if Discord refused or didn't answer. */
export async function postToDiscord(webhook: string, message: DiscordMessage): Promise<boolean> {
  if (!DISCORD_WEBHOOK.test(webhook)) return false;
  try {
    const res = await fetch(`${webhook}?wait=false`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "Laurel", allowed_mentions: { parse: [] }, ...message }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Sends messages after the response is finished (in order). */
export function postLater(webhook: string | null | undefined, ...messages: (DiscordMessage | null)[]) {
  const list = messages.filter((m): m is DiscordMessage => m !== null);
  if (!webhook || list.length === 0) return;
  after(async () => {
    for (const m of list) await postToDiscord(webhook, m);
  });
}

type T = { name: string; url: string };

export const connectedMessage = (t: T): DiscordMessage => ({
  embeds: [{ title: cut(t.name, 250), url: t.url, color: GREEN, description: "✅ Laurel is connected. Results and news from this tournament will be posted in this channel." }],
});

export const signupsOpenMessage = (t: T & { joinUrl: string; spots: string | null; closes: string | null }): DiscordMessage => ({
  embeds: [
    {
      title: `📝 Sign-ups are open: ${cut(t.name, 230)}`,
      url: t.joinUrl,
      color: BLUE,
      description: [`[Sign up here](${t.joinUrl})`, t.spots, t.closes && `Closes ${t.closes}`].filter(Boolean).join("\n"),
    },
  ],
});

export const startedMessage = (t: T & { entries: number; unit: string; format: string }): DiscordMessage => ({
  embeds: [{ title: `🏁 ${cut(t.name, 240)} has started`, url: t.url, color: RED, description: `${t.entries} ${t.unit}${t.entries === 1 ? "" : "s"} · ${t.format}\n[Follow the bracket](${t.url})` }],
});

export const announcementMessage = (t: T & { text: string }): DiscordMessage => ({
  embeds: [{ title: `📣 ${cut(t.name, 240)}`, url: t.url, color: BLUE, description: cut(esc(t.text), 3500) }],
});

export const resultMessage = (
  t: T & { round: string; p1: string; p2: string; s1: number | null; s2: number | null; winner: "p1" | "p2" | null; corrected?: boolean },
): DiscordMessage => {
  const side = (name: string, won: boolean) => (won ? `**${esc(name)}**` : esc(name));
  const score = t.s1 !== null && t.s2 !== null ? ` ${t.s1} – ${t.s2} ` : " vs ";
  return {
    embeds: [
      {
        description: `${t.corrected ? "✏️ Corrected: " : ""}${side(t.p1, t.winner === "p1")}${score}${side(t.p2, t.winner === "p2")}${t.winner === null ? " · draw" : ""}`,
        color: 0x71717a,
        footer: { text: cut(`${t.name} · ${t.round}`, 200) },
      },
    ],
  };
};

export const finalMessage = (t: T & { resultsUrl: string; rows: { label: string; names: string[]; prize: string | null }[]; mvp: string | null }): DiscordMessage => {
  const [first, ...rest] = t.rows;
  const line = (r: (typeof t.rows)[number]) => `**${r.label}** ${r.names.map(esc).join(", ")}${r.prize ? ` · ${esc(r.prize)}` : ""}`;
  return {
    embeds: [
      {
        title: `🏆 ${cut(t.name, 240)} is over`,
        url: t.resultsUrl,
        color: GOLD,
        description: [
          first && `## ${first.names.map(esc).join(" & ")}\nChampion${first.prize ? ` · ${esc(first.prize)}` : ""}`,
          t.mvp && `★ Finals MVP: **${esc(t.mvp)}**`,
          rest.length > 0 && rest.slice(0, 7).map(line).join("\n"),
          `[See the results](${t.resultsUrl})`,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
  };
};

/** One game of a best-of series: "Game 2 · Hawks win · Owls 1 – 1 Hawks". */
export const gameMessage = (t: T & { round: string; game: number; p1: string; p2: string; s1: number; s2: number; winner: 1 | 2 }): DiscordMessage => ({
  embeds: [
    {
      description: `Game ${t.game} · **${esc(t.winner === 1 ? t.p1 : t.p2)}** win${"s"}\n${esc(t.p1)} ${t.s1} – ${t.s2} ${esc(t.p2)}`,
      color: 0x52525b,
      footer: { text: cut(`${t.name} · ${t.round}`, 200) },
    },
  ],
});
