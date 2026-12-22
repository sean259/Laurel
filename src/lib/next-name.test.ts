import { describe, expect, it } from "vitest";
import { nextName } from "./next-name";

describe("nextName", () => {
  it("bumps or adds a number", () => {
    expect(nextName("Weekly Cup 3")).toBe("Weekly Cup 4");
    expect(nextName("Cup #9")).toBe("Cup #10");
    expect(nextName("Season 2 Finals")).toBe("Season 2 Finals 2");
    expect(nextName("Summer Cup")).toBe("Summer Cup 2");
    expect(nextName("2026")).toBe("2027");
    expect(nextName("x".repeat(100)).length).toBe(100);
  });
});
