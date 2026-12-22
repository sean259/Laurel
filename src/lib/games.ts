/**
 * Common games with their usual setup. Picking one in the form fills these in; the organizer can
 * still change everything, and any game not listed can simply be typed.
 */
export type GamePreset = {
  name: string;
  teamSize: number;
  teamMode: "RANDOM" | "SQUADS";
  bestOf: number;
  finalsBestOf: number | null;
  /** Other common ways to play it, offered as one-click alternatives. */
  variants?: { label: string; teamSize: number }[];
};

const esport = (name: string): GamePreset => ({ name, teamSize: 5, teamMode: "SQUADS", bestOf: 3, finalsBestOf: 5 });
const duel = (name: string, bestOf = 1): GamePreset => ({ name, teamSize: 1, teamMode: "RANDOM", bestOf, finalsBestOf: bestOf > 1 ? bestOf + 2 : 3 });

export const GAMES: GamePreset[] = [
  esport("Mobile Legends (MLBB)"),
  esport("Valorant"),
  esport("League of Legends"),
  esport("Dota 2"),
  esport("Counter-Strike 2"),
  esport("Call of Duty: Mobile"),
  esport("Honor of Kings"),
  { name: "Wild Rift", teamSize: 5, teamMode: "SQUADS", bestOf: 3, finalsBestOf: 5 },
  { name: "Rocket League", teamSize: 3, teamMode: "SQUADS", bestOf: 3, finalsBestOf: 5, variants: [{ label: "2v2", teamSize: 2 }, { label: "1v1", teamSize: 1 }] },
  { name: "Basketball", teamSize: 5, teamMode: "SQUADS", bestOf: 1, finalsBestOf: null, variants: [{ label: "3x3", teamSize: 3 }] },
  { name: "Volleyball", teamSize: 6, teamMode: "SQUADS", bestOf: 3, finalsBestOf: 5, variants: [{ label: "Beach 2v2", teamSize: 2 }] },
  { name: "Futsal", teamSize: 5, teamMode: "SQUADS", bestOf: 1, finalsBestOf: null },
  { name: "Football", teamSize: 11, teamMode: "SQUADS", bestOf: 1, finalsBestOf: null, variants: [{ label: "7-a-side", teamSize: 7 }, { label: "5-a-side", teamSize: 5 }] },
  { name: "Badminton", teamSize: 1, teamMode: "RANDOM", bestOf: 3, finalsBestOf: null, variants: [{ label: "Doubles", teamSize: 2 }] },
  { name: "Tennis", teamSize: 1, teamMode: "RANDOM", bestOf: 3, finalsBestOf: 5, variants: [{ label: "Doubles", teamSize: 2 }] },
  { name: "Table tennis", teamSize: 1, teamMode: "RANDOM", bestOf: 5, finalsBestOf: 7, variants: [{ label: "Doubles", teamSize: 2 }] },
  { name: "Pickleball", teamSize: 2, teamMode: "SQUADS", bestOf: 3, finalsBestOf: null, variants: [{ label: "Singles", teamSize: 1 }] },
  duel("Chess"),
  duel("Tekken 8", 3),
  duel("Street Fighter 6", 3),
  duel("EA Sports FC"),
  duel("Super Smash Bros.", 3),
  duel("Billiards", 3),
];

/** The preset for a game name (case and spacing ignored), if there is one. */
export function findGame(name: string): GamePreset | undefined {
  const key = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return undefined;
  return GAMES.find((g) => g.name.toLowerCase() === key || g.name.toLowerCase().replace(/\s*\(.*\)$/, "") === key || (key === "mlbb" && g.name.startsWith("Mobile Legends")));
}

/** "5v5 squads · Best of 3 · final Bo5" */
export function presetSummary(g: GamePreset): string {
  const size = g.teamSize === 1 ? "1v1" : `${g.teamSize}v${g.teamSize} ${g.teamMode === "SQUADS" ? "squads" : "random teams"}`;
  const len = g.bestOf > 1 ? `Best of ${g.bestOf}` : "Single game";
  return [size, len, g.finalsBestOf && g.finalsBestOf !== g.bestOf ? `final Bo${g.finalsBestOf}` : null].filter(Boolean).join(" · ");
}
