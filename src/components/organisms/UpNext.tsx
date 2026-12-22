import type { Match } from "@prisma/client";
import { groupName } from "@/lib/groups";
import { LocalTime } from "../molecules/LocalTime";
import { SectionHeading } from "../molecules/SectionHeading";

const roundName = (m: Pick<Match, "bracket" | "round" | "group">) =>
  m.bracket === "GRAND_FINAL"
    ? m.round === 1
      ? "Grand final"
      : "Bracket reset"
    : m.bracket === "LOSERS"
      ? `Losers R${m.round}`
      : m.bracket === "GROUP"
        ? `${groupName(m.group ?? 0)} · R${m.round}`
        : m.bracket === "THIRD_PLACE"
          ? "Third place"
          : `Round ${m.round}`;

/**
 * The schedule: matches the organizer gave a time or place that haven't been played yet, soonest
 * first (those with only a place come last). Each row jumps to the match in the bracket.
 */
export function UpNext({ matches, names }: { matches: Match[]; names: Record<string, string> }) {
  const upcoming = matches
    .filter((m) => !m.bye && m.status !== "COMPLETED" && (m.scheduledAt !== null || m.location !== null))
    .sort((a, b) => (a.scheduledAt?.getTime() ?? Infinity) - (b.scheduledAt?.getTime() ?? Infinity));
  if (upcoming.length === 0) return null;
  const shown = upcoming.slice(0, 8);

  return (
    <section>
      <SectionHeading title="Up next" count={upcoming.length} description="Scheduled matches. Times are in your time zone." />
      <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {shown.map((m) => (
          <li key={m.id}>
            <a href={`#match-${m.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-canvas">
              <span className="w-40 shrink-0 text-sm font-semibold text-ink tabular-nums">
                {m.scheduledAt ? <LocalTime iso={m.scheduledAt.toISOString()} /> : <span className="font-normal text-subtle">Time TBA</span>}
              </span>
              <span className="min-w-0 flex-1 text-sm text-ink">
                <span className="font-medium">{m.participant1Id ? names[m.participant1Id] : "TBD"}</span>
                <span className="px-1.5 text-subtle">vs</span>
                <span className="font-medium">{m.participant2Id ? names[m.participant2Id] : "TBD"}</span>
              </span>
              <span className="flex items-center gap-2 text-xs text-muted">
                {m.location && <span className="rounded-full bg-surface-sunken px-2 py-0.5 font-medium text-ink">{m.location}</span>}
                <span>{roundName(m)}</span>
                {m.status === "READY" && <span className="rounded-full bg-accent-tint px-2 py-0.5 font-semibold text-accent-tint-ink">Ready</span>}
              </span>
            </a>
          </li>
        ))}
      </ol>
      {upcoming.length > shown.length && <p className="mt-2 text-xs text-subtle">And {upcoming.length - shown.length} more in the bracket below.</p>}
    </section>
  );
}
