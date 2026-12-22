import { describe, expect, it } from "vitest";
import { overlayView, scoreboardMatch } from "./overlay";

const m = (id: string, status: string, round: number, position = 0, extra = {}) => ({
  id, status, round, position, bye: false, scheduledAt: null as Date | null, participant1Id: "a", participant2Id: "b", bracket: "WINNERS", ...extra,
});

describe("overlay", () => {
  it("reads the view, defaulting to auto", () => {
    expect(overlayView("bracket")).toBe("bracket");
    expect(overlayView("nope")).toBe("auto");
    expect(overlayView(undefined)).toBe("auto");
  });
  it("shows the picked match, else the next one, else the last one played", () => {
    const ms = [m("done", "COMPLETED", 1), m("r2", "READY", 2), m("r1", "READY", 1, 3), m("tbd", "PENDING", 3, 0, { participant2Id: null })];
    expect(scoreboardMatch(ms, "done")?.id).toBe("done");
    expect(scoreboardMatch(ms, "tbd")?.id).toBe("r1"); // can't show a match without both sides
    expect(scoreboardMatch(ms)?.id).toBe("r1");
    expect(scoreboardMatch([m("soon", "READY", 3, 0, { scheduledAt: new Date(1) }), m("r1", "READY", 1)])?.id).toBe("soon");
    expect(scoreboardMatch([m("a", "COMPLETED", 1), m("b", "COMPLETED", 2)])?.id).toBe("b");
    expect(scoreboardMatch([])).toBeNull();
  });
});
