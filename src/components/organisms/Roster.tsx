import type { Participant, Player } from "@prisma/client";
import { Avatar } from "../atoms/Avatar";
import { PlayerName } from "../molecules/PlayerName";
import { EditableName } from "../molecules/EditableName";
import { missingRoles } from "@/lib/squads";

/** Teams as cards: seed, team name and members. `canRename` adds a rename button (organizer only). */
export function TeamGrid({
  teams,
  showSeeds = true,
  canRename = false,
  starters,
  needs,
  roles = [],
  profiles = false,
}: {
  /** Link players to their profiles. */
  profiles?: boolean;
  teams: (Pick<Participant, "id" | "seed" | "name" | "members"> & { memberRoles?: string[] })[];
  showSeeds?: boolean;
  canRename?: boolean;
  /** Squads: players after this many are marked as subs. */
  starters?: number;
  /** Squads before the start: flag teams with fewer players than this. */
  needs?: number;
  /** The tournament's roles: shown before the start as the ones a short team still lacks. */
  roles?: string[];
}) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {teams.map((p) => (
        <li key={p.id} className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-strong">
          <div className="flex min-h-7 items-center gap-2.5">
            {/* Team names are often "Team 1", "Team 2"…, so the badge shows the team's number (its seed). */}
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-tint font-display text-sm font-semibold tabular-nums text-accent-tint-ink">
              <span className="sr-only">{showSeeds ? "Seed " : "Team "}</span>
              {p.seed}
            </span>
            {canRename ? (
              <EditableName participantId={p.id} name={p.name} className="font-semibold text-ink" />
            ) : (
              <span className="font-semibold text-ink">{p.name}</span>
            )}
            {needs !== undefined && p.members.length < needs && (
              <span className="ml-auto shrink-0 rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-tint-ink">
                Needs {needs - p.members.length} more
              </span>
            )}
          </div>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {p.members.map((m, i) => (
              <li key={i} className="inline-flex items-center gap-1.5 rounded-full bg-surface-sunken py-0.5 pl-0.5 pr-2.5 text-xs font-medium text-muted">
                <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-surface text-[10px] font-semibold text-ink">
                  {m.trim().charAt(0).toUpperCase()}
                </span>
                <PlayerName name={m} link={profiles} />
                {p.memberRoles?.[i] && <span className="font-normal text-subtle">· {p.memberRoles[i]}</span>}
                {starters !== undefined && i >= starters && <span className="text-[10px] font-semibold uppercase tracking-wide text-subtle">sub</span>}
              </li>
            ))}
            {needs !== undefined &&
              Array.from({ length: Math.max(0, needs - p.members.length) }, (_, i) => (
                <li key={`open-${i}`} className="rounded-full border border-dashed border-line-strong px-2.5 py-0.5 text-xs text-subtle">
                  Open spot
                </li>
              ))}
          </ul>
          {needs !== undefined && roles.length > 0 && p.members.length < needs && missingRoles(roles, p.memberRoles ?? []).length > 0 && (
            <p className="mt-2 text-xs text-muted">
              Looking for: <span className="font-medium text-ink">{missingRoles(roles, p.memberRoles ?? []).join(", ")}</span>
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Seeded solo entries in a numbered grid. */
export function SeedList({ entries, profiles = false }: { entries: Pick<Participant, "id" | "seed" | "name">[]; profiles?: boolean }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((p) => (
        <li key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
          <span className="w-6 text-right text-xs font-medium tabular-nums text-subtle">
            <span className="sr-only">Seed </span>
            {p.seed}
          </span>
          <PlayerName name={p.name} link={profiles} className="truncate font-medium text-ink" />
        </li>
      ))}
    </ol>
  );
}

/** Unsorted pool of players waiting to be mixed into teams. */
export function PlayerPool({ players, profiles = false }: { players: (Pick<Player, "id" | "name"> & { role?: string | null })[]; profiles?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {players.map((p) => (
        <li key={p.id} className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-sm text-ink">
          <Avatar label={p.name} />
          <PlayerName name={p.name} link={profiles} />
          {p.role && <span className="text-muted">· {p.role}</span>}
        </li>
      ))}
    </ul>
  );
}
