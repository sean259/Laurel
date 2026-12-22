import { winsNeeded } from "./series";

/**
 * Game-by-game scores for best-of series. A match's `games` lists who won each game played so
 * far: 1 for the first entry, 2 for the second. The series ends when one side has enough wins.
 */
export type Side = 1 | 2;

export const tally = (games: readonly number[]): [number, number] => [games.filter((g) => g === 1).length, games.filter((g) => g === 2).length];

/** The side that has won the series, or null while it's still going. */
export function seriesWinner(games: readonly number[], bestOf: number): Side | null {
  const [a, b] = tally(games);
  const need = winsNeeded(bestOf);
  return a >= need ? 1 : b >= need ? 2 : null;
}

/** Can another game be added? Only while neither side has won. */
export const canAddGame = (games: readonly number[], bestOf: number) => bestOf > 1 && seriesWinner(games, bestOf) === null;

/** Do the games add up to this final score? (Otherwise they're stale and get cleared.) */
export const gamesMatch = (games: readonly number[], score1: number | null, score2: number | null) => {
  const [a, b] = tally(games);
  return a === score1 && b === score2;
};
