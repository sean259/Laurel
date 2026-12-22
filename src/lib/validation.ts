import { z } from "zod";
import { parseSquadLine, squadsError } from "./squads";
import { ACCENTS } from "./accents";

const name = z.string().trim().min(1, "Name is required").max(100);
const format = z.enum(["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN", "SWISS", "GROUPS"]);
// Groups format (see groups.ts) and the third-place match.
const groupCount = z.number().int().min(2, "Use at least 2 groups").max(8, "At most 8 groups");
const advancePerGroup = z.number().int().min(1).max(4, "At most 4 can go through from each group");
const thirdPlace = z.boolean();
// Team games: roles players pick from at sign-up.
const role = z.string().trim().max(20, "Roles can be up to 20 characters");
const roles = z.array(role.min(1)).max(12, "At most 12 roles");
export const RULES_MAX = 3000;
export const ANNOUNCEMENT_MAX = 500;
export const FEE_MAX = 60;
const entryFee = z.string().trim().max(FEE_MAX, `The entry fee can be up to ${FEE_MAX} characters`);
const accent = z.enum(ACCENTS.map((a) => a.id) as [string, ...string[]]);
export const MAX_HELPERS = 10;
export const PRIZE_MAX = 60;
export const MAX_PRIZES = 8;
const rules = z.string().trim().max(RULES_MAX, `Rules can be up to ${RULES_MAX} characters`);
// Prizes by place; empty places in the middle are kept, trailing ones dropped.
const prizes = z
  .array(z.string().trim().max(PRIZE_MAX, `Prizes can be up to ${PRIZE_MAX} characters`))
  .max(MAX_PRIZES, `At most ${MAX_PRIZES} prizes`)
  .transform((list) => {
    const out = [...list];
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  });
const playerName = z.string().trim().min(1, "Enter a name").max(60, "Names can be up to 60 characters");
export const MAX_ENTRIES = 256;
// Entries are player names, or for squad tournaments "Team: Player, Player, …" lines (checked by entriesError).
const participants = z.array(z.string().trim().min(1, "Enter a name").max(800)).max(MAX_ENTRIES, `Maximum is ${MAX_ENTRIES} entries`);
export const MAX_TEAM_SIZE = 11;
export const teamMode = z.enum(["RANDOM", "SQUADS"]);
export type TeamMode = z.infer<typeof teamMode>;
const teamSize = z.number().int().min(1).max(MAX_TEAM_SIZE);

/** Fewest players a tournament can start with: 2 entries, or enough players for 2 teams. */
export const minPlayers = (size: number) => (size > 1 ? size * 2 : 2);

/** Squad tournaments: entries are whole teams. */
export const isSquads = (t: { teamSize: number; teamMode: string }) => t.teamSize > 1 && t.teamMode === "SQUADS";

/** Fewest entries in the list to start: 2 squads, or minPlayers. */
export const minEntries = (size: number, mode: string) => (size > 1 && mode === "SQUADS" ? 2 : minPlayers(size));

/** What's wrong with a list of entries for this kind of tournament, or null. */
export function entriesError(list: string[], size: number, mode: string): string | null {
  if (size > 1 && mode === "SQUADS") return squadsError(list.map(parseSquadLine), size);
  const tooLong = list.find((n) => n.length > 60);
  return tooLong ? "Names can be up to 60 characters" : null;
}

export const visibility = z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]);
export const PRIVATE_SIGNUPS_ERROR = "Private tournaments can't take sign-ups. Make it unlisted to share a sign-up link.";

// Sign-up limits. null clears a limit. The close time is an ISO date-time (the browser converts local time).
const maxEntries = z.number().int().min(2, "Allow at least 2 spots").max(MAX_ENTRIES, `At most ${MAX_ENTRIES} spots`).nullable();
// Match length (see series.ts). finalsBestOf null = the final is as long as every other match.
const bestOf = z.union([z.literal(1), z.literal(3), z.literal(5), z.literal(7)], { message: "Pick 1, 3, 5 or 7 games" });
const finalsBestOf = bestOf.nullable();
const registrationClosesAt = z.string().datetime({ offset: true, message: "Enter a valid date and time" }).nullable();

export const createTournamentSchema = z
  .object({
    name,
    game: z.string().trim().max(100).optional(),
    format,
    teamSize: teamSize.default(1),
    teamMode: teamMode.default("RANDOM"),
    bestOf: bestOf.default(1),
    finalsBestOf: finalsBestOf.default(null),
    groupCount: groupCount.default(2),
    advancePerGroup: advancePerGroup.default(2),
    thirdPlace: thirdPlace.default(false),
    roles: roles.default([]),
    rules: rules.optional(),
    prizes: prizes.default([]),
    entryFee: entryFee.optional(),
    accent: accent.nullable().optional(),
    registrationOpen: z.boolean().default(false),
    visibility: visibility.default("PUBLIC"),
    // Solo: the bracket entries in seed order. Teams: the pool of players to mix.
    participants,
  })
  .refine((t) => t.registrationOpen || t.participants.length >= minEntries(t.teamSize, t.teamMode), {
    message: "Add more players, or let players sign up with a link",
  })
  .superRefine((t, ctx) => {
    const e = entriesError(t.participants, t.teamSize, t.teamMode);
    if (e) ctx.addIssue({ code: "custom", message: e });
  })
  .refine((t) => !(t.registrationOpen && t.visibility === "PRIVATE"), { message: PRIVATE_SIGNUPS_ERROR });

/**
 * Edit a tournament. Every field is optional. Format, team size and player changes are only
 * allowed in DRAFT, except renaming participants (same count, same order) at any time.
 */
export const updateTournamentSchema = z.object({
  name: name.optional(),
  game: z.string().trim().max(100).nullable().optional(), // "" or null clears it
  format: format.optional(),
  teamSize: teamSize.optional(),
  teamMode: teamMode.optional(),
  bestOf: bestOf.optional(),
  finalsBestOf: finalsBestOf.optional(),
  groupCount: groupCount.optional(),
  advancePerGroup: advancePerGroup.optional(),
  thirdPlace: thirdPlace.optional(),
  roles: roles.optional(),
  rules: rules.nullable().optional(), // "" or null clears them
  prizes: prizes.optional(),
  entryFee: entryFee.nullable().optional(), // "" or null clears it
  accent: accent.nullable().optional(),
  registrationOpen: z.boolean().optional(),
  checkInOpen: z.boolean().optional(),
  visibility: visibility.optional(),
  maxEntries: maxEntries.optional(),
  registrationClosesAt: registrationClosesAt.optional(),
  participants: participants.optional(),
  /** The list the editor started from. If it no longer matches, someone signed up meanwhile. */
  previousParticipants: participants.optional(),
});

// role: random-teams tournaments with roles (the role the player prefers)
export const joinSchema = z.object({ name: playerName, role: role.optional() });

/**
 * Squad tournaments take three kinds of sign-up: a team (name and the players known so far; roster
 * size is checked against the tournament), a teammate joining from a team's invite link, or a
 * free agent looking for a team.
 */
export const joinSquadSchema = z.union([
  // roles: one per member, in the same order ("" = none)
  z.object({ team: playerName, members: z.array(playerName).min(1, "Add at least one player").max(MAX_TEAM_SIZE + 2), roles: z.array(role).max(MAX_TEAM_SIZE + 2).optional() }),
  // key: a free agent's own key, so they can move onto the team under the name they signed up with
  z.object({ invite: z.string().max(20), name: playerName, role: role.optional(), key: z.string().max(64).optional() }),
  z.object({ freeAgent: z.literal(true), name: playerName, role: role.optional() }),
]);

export const renameSchema = z.object({ name: playerName });

export const reportScoreSchema = z
  .object({
    score1: z.number().int().min(0),
    score2: z.number().int().min(0),
  })
  .refine((s) => s.score1 !== s.score2, { message: "Ties are not supported yet" });
