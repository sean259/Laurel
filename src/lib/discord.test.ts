import { describe, expect, it } from "vitest";
import { DISCORD_WEBHOOK, esc, finalMessage, resultMessage } from "./discord";

describe("discord", () => {
  it("only accepts Discord webhook URLs", () => {
    expect(DISCORD_WEBHOOK.test("https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_-ABCDEFG")).toBe(true);
    expect(DISCORD_WEBHOOK.test("https://discordapp.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz")).toBe(true);
    expect(DISCORD_WEBHOOK.test("https://evil.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz")).toBe(false);
    expect(DISCORD_WEBHOOK.test("https://discord.com/api/webhooks/1/x")).toBe(false);
    expect(DISCORD_WEBHOOK.test("http://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz")).toBe(false);
  });
  it("escapes markdown and mentions in names", () => {
    expect(esc("*Ana*")).toBe("\\*Ana\\*");
    expect(esc("@everyone")).not.toBe("@everyone");
  });
  it("bolds the winner and lists placements", () => {
    const r = resultMessage({ name: "Cup", url: "u", round: "Final", p1: "Owls", p2: "Hawks", s1: 2, s2: 1, winner: "p1" });
    expect(r.embeds![0].description).toBe("**Owls** 2 – 1 Hawks");
    const f = finalMessage({ name: "Cup", url: "u", resultsUrl: "r", mvp: "Ana", rows: [{ label: "1st", names: ["Owls"], prize: "₱1000" }, { label: "2nd", names: ["Hawks"], prize: null }] });
    expect(f.embeds![0].description).toContain("## Owls");
    expect(f.embeds![0].description).toContain("Finals MVP: **Ana**");
    expect(f.embeds![0].description).toContain("**2nd** Hawks");
  });
});

describe("corrections", () => {
  it("marks a corrected result", () => {
    const r = resultMessage({ name: "Cup", url: "u", round: "Final", p1: "Owls", p2: "Hawks", s1: 1, s2: 2, winner: "p2", corrected: true });
    expect(r.embeds![0].description).toBe("✏️ Corrected: Owls 1 – 2 **Hawks**");
  });
});

describe("reminders", async () => {
  const { closingSoonMessage, upcomingMessage } = await import("./discord");
  it("says how long until sign-ups close and how many spots are left", () => {
    const at = new Date("2026-12-24T12:00:00Z");
    const m = closingSoonMessage({ name: "Cup", url: "u", joinUrl: "j", closesAt: at, spotsLeft: 1, signedUp: 9, unit: "player" });
    expect(m.embeds![0].description).toContain(`<t:${at.getTime() / 1000}:R>`);
    expect(m.embeds![0].description).toContain("1 spot left.");
    expect(closingSoonMessage({ name: "Cup", url: "u", joinUrl: "j", closesAt: at, spotsLeft: null, signedUp: 1, unit: "team" }).embeds![0].description).toContain("1 team signed up");
  });
  it("lists upcoming matches with times and places", () => {
    const m = upcomingMessage({ name: "Cup", url: "u", matches: [{ at: new Date(0), p1: "Owls", p2: "Hawks", round: "Final", place: "Table 2" }] });
    expect(m.embeds![0].description).toBe("<t:0:t> (<t:0:R>) · **Owls** vs **Hawks** · Final · Table 2");
  });
});
