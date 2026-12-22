/**
 * Match length. A best-of-N series is entered as games won (e.g. 2–1 in a best of 3);
 * a single game (bestOf 1) takes any scores, as long as they aren't tied.
 */
export const BEST_OF_OPTIONS = [1, 3, 5, 7] as const;

export const winsNeeded = (bestOf: number) => Math.floor(bestOf / 2) + 1;

export const bestOfLabel = (bestOf: number) => (bestOf <= 1 ? "Single game" : `Best of ${bestOf}`);

/** Why a score can't be saved for a match of this length, or null if it's fine. */
export function seriesError(bestOf: number, score1: number, score2: number): string | null {
  if (score1 === score2) return "Scores can't be tied: one side has to win.";
  if (bestOf <= 1) return null;
  const need = winsNeeded(bestOf);
  if (Math.max(score1, score2) !== need || Math.min(score1, score2) >= need) {
    return `Best of ${bestOf}: enter games won. The winner has ${need} (e.g. ${need}–${need - 1}).`;
  }
  return null;
}

type MatchLike = { bracket: string; round: number };

/** The final: the last round of single elimination or the playoffs, or double elimination's grand final (and reset). */
export function isFinal(format: string, match: MatchLike, matches: MatchLike[]): boolean {
  if (format === "DOUBLE_ELIMINATION") return match.bracket === "GRAND_FINAL";
  if (format === "SINGLE_ELIMINATION" || format === "GROUPS") {
    return match.bracket === "WINNERS" && match.round === Math.max(...matches.filter((m) => m.bracket === "WINNERS").map((m) => m.round));
  }
  return false;
}

/** How long this match is, given the tournament's settings. */
export function matchBestOf(
  t: { format: string; bestOf: number; finalsBestOf: number | null },
  match: MatchLike,
  matches: MatchLike[],
): number {
  return t.finalsBestOf && isFinal(t.format, match, matches) ? t.finalsBestOf : t.bestOf;
}
