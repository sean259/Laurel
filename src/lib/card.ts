/**
 * Public summary of a tournament for its link-preview image: what /api/tournaments/<id>/card
 * returns and the image worker (og-worker/) draws. Kept free of imports so the worker can share it.
 */
export type TournamentCard = {
  name: string;
  status: "DRAFT" | "IN_PROGRESS" | "COMPLETED";
  facts: string[];
  signupsOpen: boolean;
  count: number;
  maxEntries: number | null;
  played: number;
  total: number;
  champion: string | null;
  /** Up to two of the latest results, newest round first. */
  latest: { p1: string; s1: number | null; p2: string; s2: number | null; winner: 1 | 2 }[];
  /** First few names signed up so far, and how many in all. */
  roster: string[];
  rosterCount: number;
};
