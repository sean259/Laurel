import { describe, expect, it } from "vitest";
import { signupState } from "./signups";
import { MAX_ENTRIES } from "./validation";

const base = { status: "DRAFT", registrationOpen: true, maxEntries: null, registrationClosesAt: null };
const now = new Date("2026-12-20T12:00:00Z");

describe("signupState", () => {
  it("is open when switched on, with no limits", () => {
    expect(signupState(base, 5, now)).toBe("open");
  });

  it("is closed once the tournament has started, whatever else is set", () => {
    expect(signupState({ ...base, status: "IN_PROGRESS" }, 0, now)).toBe("started");
    expect(signupState({ ...base, status: "COMPLETED", registrationOpen: false }, 0, now)).toBe("started");
  });

  it("is off when the organizer switched it off", () => {
    expect(signupState({ ...base, registrationOpen: false }, 0, now)).toBe("off");
  });

  it("closes at the closing time, not before", () => {
    const closesAt = new Date("2026-12-20T12:00:00Z");
    expect(signupState({ ...base, registrationClosesAt: closesAt }, 0, new Date("2026-12-20T11:59:59Z"))).toBe("open");
    expect(signupState({ ...base, registrationClosesAt: closesAt }, 0, closesAt)).toBe("closed");
  });

  it("is full when every spot is taken", () => {
    expect(signupState({ ...base, maxEntries: 8 }, 7, now)).toBe("open");
    expect(signupState({ ...base, maxEntries: 8 }, 8, now)).toBe("full");
    expect(signupState({ ...base, maxEntries: 8 }, 10, now)).toBe("full"); // organizer added more by hand
  });

  it("still enforces the hard maximum with no limit set", () => {
    expect(signupState(base, MAX_ENTRIES - 1, now)).toBe("open");
    expect(signupState(base, MAX_ENTRIES, now)).toBe("full");
  });

  it("reports a passed closing time before a full list", () => {
    expect(signupState({ ...base, maxEntries: 2, registrationClosesAt: new Date("2026-12-01T00:00:00Z") }, 2, now)).toBe("closed");
  });
});
