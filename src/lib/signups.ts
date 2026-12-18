import { MAX_ENTRIES } from "./validation";

/**
 * Whether the public sign-up link accepts new names right now, and if not, why.
 * The close date and the spot limit take effect on their own: nothing has to run when they pass.
 */
export type SignupState = "open" | "started" | "off" | "closed" | "full";

type Signups = {
  status: string;
  registrationOpen: boolean;
  maxEntries: number | null;
  registrationClosesAt: Date | null;
};

/** `count` is how many have signed up so far: players for team tournaments, entries for solo. */
export function signupState(t: Signups, count: number, now: Date = new Date()): SignupState {
  if (t.status !== "DRAFT") return "started";
  if (!t.registrationOpen) return "off";
  if (t.registrationClosesAt && now >= t.registrationClosesAt) return "closed";
  if (count >= (t.maxEntries ?? MAX_ENTRIES)) return "full";
  return "open";
}

export const SIGNUP_CLOSED_MESSAGES: Record<Exclude<SignupState, "open">, string> = {
  started: "This tournament has already started.",
  off: "Sign-ups are closed right now.",
  closed: "Sign-ups for this tournament have closed.",
  full: "This tournament is full.",
};
