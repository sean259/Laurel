import { describe, expect, it } from "vitest";
import { scrub } from "./alerts";

describe("scrub", () => {
  it("removes database URLs, hosts, emails and player keys", () => {
    const out = scrub("connect postgresql://user:pw@ep-x.ap-southeast-1.aws.neon.tech/db failed for a@b.co at /t/1?key=abc123_-x");
    expect(out).not.toMatch(/pw|neon\.tech|a@b\.co|abc123/);
    expect(scrub("host ep-cool-1.ap-southeast-1.aws.neon.tech refused")).toBe("host [database host] refused");
  });
});

describe("sendAlert", () => {
  it("posts to a Discord webhook, once per repeated error, and never elsewhere", async () => {
    const { vi } = await import("vitest");
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push(`${url} ${init.body}`);
      return new Response(null, { status: 204 });
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { sendAlert } = await import("./alerts");

    vi.stubEnv("ALERT_WEBHOOK_URL", "https://example.com/hook");
    expect(await sendAlert({ title: "Boom" })).toBe(false);
    expect(calls).toHaveLength(0);

    vi.stubEnv("ALERT_WEBHOOK_URL", "https://discord.com/api/webhooks/1/abc");
    expect(await sendAlert({ title: "Boom", path: "/t/1", detail: "at postgres://u:p@h/db" })).toBe(true);
    expect(await sendAlert({ title: "Boom", path: "/t/1", detail: "at postgres://u:p@h/db" })).toBe(false); // same error again
    expect(await sendAlert({ title: "Other" })).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0]).not.toContain("u:p@h");
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
