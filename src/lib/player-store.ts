/**
 * Player keys saved in this browser, per tournament (browser only). A browser can hold several:
 * the JoinForm lets one person sign up friends too.
 */
export type SavedPlayer = { name: string; key: string };

const slot = (tournamentId: string) => `laurel:players:${tournamentId}`;

export function savedPlayers(tournamentId: string): SavedPlayer[] {
  try {
    const list = JSON.parse(localStorage.getItem(slot(tournamentId)) ?? "[]");
    return Array.isArray(list) ? list.filter((p) => typeof p?.key === "string").slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function setSavedPlayers(tournamentId: string, players: SavedPlayer[]) {
  try {
    if (players.length) localStorage.setItem(slot(tournamentId), JSON.stringify(players.slice(0, 10)));
    else localStorage.removeItem(slot(tournamentId));
  } catch {
    // Storage off (private mode): the personal link still works.
  }
}

export function savePlayer(tournamentId: string, player: SavedPlayer) {
  setSavedPlayers(tournamentId, [player, ...savedPlayers(tournamentId).filter((p) => p.key !== player.key)]);
}

/** The personal link: opening it on any device remembers the player there. */
export const playerLink = (tournamentId: string, key: string) =>
  `${window.location.origin}/tournaments/${tournamentId}?key=${encodeURIComponent(key)}`;

/** A squad's invite link: teammates open it to add themselves to the team. */
export const teamLink = (tournamentId: string, code: string) => `${window.location.origin}/tournaments/${tournamentId}/join?team=${encodeURIComponent(code)}`;
