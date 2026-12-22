import Link from "next/link";
import { accentStyle, findAccent } from "@/lib/accents";
import { bannerUrl } from "@/lib/banner";
import type { Tournament } from "@prisma/client";
import { formatLabel, visibilityLabel } from "@/lib/formats";
import type { Progress } from "@/lib/progress";
import { Badge } from "../atoms/Badge";
import { StatusBadge } from "../molecules/StatusBadge";

const dateFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
const dayFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
// "Dec 22" this year, "Dec 22, 2025" before.
const shortDate = (d: Date) => (d.getFullYear() === new Date().getFullYear() ? dayFmt : dateFmt).format(d);

// The thin bar along the top of the card, by status.
const stripe = {
  DRAFT: "bg-line-strong",
  IN_PROGRESS: "bg-accent",
  COMPLETED: "bg-success",
} as const;

/** One tournament in the list. The whole card is a link. */
export function TournamentCard({
  tournament: t,
  players,
  mine,
  progress,
  unit = "player",
  cornerSpace = false,
  champion,
}: {
  tournament: Pick<Tournament, "id" | "name" | "game" | "status" | "format" | "teamSize" | "createdAt" | "visibility" | "registrationOpen"> &
    Partial<Pick<Tournament, "accent" | "bannerAt">>;
  players: number;
  mine: boolean;
  /** What the count is: players, or teams for squad tournaments. */
  unit?: "player" | "team";
  /** Matches played so far (shown for live tournaments). */
  progress?: Progress;
  /** Leave room in the bottom-right corner for a button placed over the card. */
  cornerSpace?: boolean;
  /** The winner, shown on finished tournaments when known. */
  champion?: string | null;
}) {
  const live = t.status === "IN_PROGRESS" && progress && progress.total > 0;
  const share = live ? Math.round((progress.played / progress.total) * 100) : 0;
  return (
    <Link
      href={`/tournaments/${t.id}`}
      data-accent={findAccent(t.accent) ? "" : undefined}
      style={accentStyle(t.accent)}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg hover:shadow-elevate motion-reduce:hover:translate-y-0"
    >
      {t.bannerAt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerUrl({ id: t.id, bannerAt: t.bannerAt })!} alt="" aria-hidden loading="lazy" className="aspect-[3/1] w-full object-cover" />
      ) : (
        <span aria-hidden className={`h-1 ${stripe[t.status]} opacity-80 transition-opacity group-hover:opacity-100`} />
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-tint font-display text-base font-semibold text-accent-tint-ink transition-transform duration-200 group-hover:scale-105"
          >
            {(t.game ?? t.name).trim().charAt(0).toUpperCase() || "?"}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm text-muted">
            {t.game ?? "Any game"}
            {mine && <span className="font-medium text-accent-ink"> · Yours</span>}
          </p>
          <StatusBadge status={t.status} />
        </div>

        <h2 className="mt-3 line-clamp-2 break-words font-display text-xl font-semibold leading-snug text-ink group-hover:text-accent-ink">{t.name}</h2>

        <div className="mb-5 mt-3">
          {live ? (
            <div>
              <div className="flex justify-between text-xs text-muted">
                <span>
                  {progress.played} of {progress.total} matches played
                </span>
                <span className="tabular-nums">{share}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(share, 3)}%` }} />
              </div>
            </div>
          ) : t.status === "COMPLETED" && champion ? (
            <p className="flex min-w-0 items-center gap-1.5 text-sm">
              <span aria-hidden>🏆</span>
              <span className="sr-only">Champion:</span>
              <span className="truncate font-semibold text-ink">{champion}</span>
            </p>
          ) : (
            t.status === "DRAFT" &&
            t.registrationOpen && (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-success-tint px-2.5 py-1 text-xs font-medium text-success-tint-ink">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" /> Sign-ups open
              </p>
            )
          )}
        </div>

        <div className={`mt-auto flex items-center gap-3 border-t border-line pt-3.5 text-xs text-muted ${cornerSpace ? "pr-10" : ""}`}>
          <span className="min-w-0 flex-1 truncate">
            {formatLabel(t.format)}
            {t.teamSize > 1 && ` · ${t.teamSize}v${t.teamSize}`}
          </span>
          {t.visibility !== "PUBLIC" && <Badge tone="neutral">{visibilityLabel(t.visibility)}</Badge>}
          <span className="shrink-0 tabular-nums text-subtle">
            {players} {unit}
            {players === 1 ? "" : "s"} · <time dateTime={t.createdAt.toISOString()}>{shortDate(t.createdAt)}</time>
          </span>
        </div>
      </div>
    </Link>
  );
}
