import { describe, expect, it } from "vitest";
import { hashKey, KEY_PATTERN, newPlayerKey } from "./player-key";

describe("player keys", () => {
  it("makes URL-safe 32-character keys that pass the format check", async () => {
    const { key } = await newPlayerKey();
    expect(key).toMatch(KEY_PATTERN);
  });

  it("stores a hash, not the key, and the same key always gives the same hash", async () => {
    const { key, hash } = await newPlayerKey();
    expect(hash).not.toContain(key);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashKey(key)).toBe(hash);
  });

  it("makes a different key every time", async () => {
    const keys = new Set(await Promise.all(Array.from({ length: 50 }, async () => (await newPlayerKey()).key)));
    expect(keys.size).toBe(50);
  });
});
