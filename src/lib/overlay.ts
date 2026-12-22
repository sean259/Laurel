/** Stream overlay views (/tournaments/[id]/overlay?view=…). */
export const OVERLAY_VIEWS = ["auto", "scoreboard", "bracket", "standings", "results"] as const;
export type OverlayView = (typeof OVERLAY_VIEWS)[number];

export const overlayView = (v: string | undefined): OverlayView => (OVERLAY_VIEWS as readonly string[]).includes(v ?? "") ? (v as OverlayView) : "auto";

type M = { id: string; status: string; bye: boolean; round: number; position: number; scheduledAt: Date | null; participant1Id: string | null; participant2Id: string | null; bracket: string };

/**
 * The match the scoreboard shows: the one picked, else the next one to play (scheduled soonest,
 * then earliest round), else the last one finished.
 */
export function scoreboardMatch<T extends M>(matches: T[], picked?: string): T | null {
  const real = matches.filter((m) => !m.bye && m.participant1Id && m.participant2Id);
  const chosen = picked && real.find((m) => m.id === picked);
  if (chosen) return chosen;
  const order = (a: T, b: T) =>
    (a.scheduledAt?.getTime() ?? Infinity) - (b.scheduledAt?.getTime() ?? Infinity) || a.round - b.round || a.position - b.position;
  const ready = real.filter((m) => m.status === "READY").sort(order);
  if (ready[0]) return ready[0];
  const done = real.filter((m) => m.status === "COMPLETED").sort((a, b) => order(b, a));
  return done.find((m) => m.bracket === "GRAND_FINAL") ?? done[0] ?? null;
}
