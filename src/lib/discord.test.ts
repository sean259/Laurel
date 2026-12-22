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
