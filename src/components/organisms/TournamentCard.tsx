import Link from "next/link";
import { accentStyle, findAccent } from "@/lib/accents";
import { bannerUrl } from "@/lib/banner";
import type { Tournament } from "@prisma/client";
import { formatLabel, visibilityLabel } from "@/lib/formats";
import type { Progress } from "@/lib/progress";
import { Badge } from "../atoms/Badge";
import { StatusBadge } from "../molecules/StatusBadge";

const dateFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

// The thin bar along the top of the card, by status.
const stripe = { DRAFT: "bg-line-strong", IN_PROGRESS: "bg-accent", COMPLETED: "bg-success" } as const;

/** One tournament in the list. The whole card is a link. */
export function TournamentCard({
  tournament: t,
  players,
  mine,
  progress,
  unit = "player",
  cornerSpace = false,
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
}) {
  const live = t.status === "IN_PROGRESS" && progress && progress.total > 0;
  const share = live ? Math.round((progress.played / progress.total) * 100) : 0;
  return (
    <Link
      href={`/tournaments/${t.id}`}
      data-accent={findAccent(t.accent) ? "" : undefined}
      style={accentStyle(t.accent)}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 pt-6 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg hover:shadow-elevate motion-reduce:hover:translate-y-0"
    >
      {t.bannerAt && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerUrl({ id: t.id, bannerAt: t.bannerAt })!} alt="" aria-hidden loading="lazy" className="-mx-5 -mt-6 mb-5 aspect-[3/1] w-[calc(100%+2.5rem)] max-w-none object-cover" />
      )}
      <span aria-hidden className={`absolute inset-x-0 top-0 z-10 h-1 ${stripe[t.status]} opacity-80 transition-opacity group-hover:opacity-100`} />
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-tint font-display text-lg font-semibold text-accent-tint-ink transition-transform duration-200 group-hover:scale-105"
        >
          {t.name.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 break-words font-display text-lg font-semibold leading-snug text-ink group-hover:text-accent-ink">{t.name}</h2>
            <StatusBadge status={t.status} />
          </div>
          <p className="mt-0.5 text-sm text-muted">
            {t.game ?? "Any game"}
            {mine && <span className="ml-1.5 font-medium text-accent-ink">· Yours</span>}
          </p>
        </div>
      </div>

      {live ? (
        <div className="mt-5">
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
      ) : (
        t.status === "DRAFT" &&
        t.registrationOpen && (
          <p className="mt-5 inline-flex items-center gap-1.5 self-start rounded-full bg-success-tint px-2.5 py-1 text-xs font-medium text-success-tint-ink">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" /> Sign-ups open
          </p>
        )
      )}

      <div className={`mt-auto flex flex-wrap items-center gap-2 pt-5 text-xs text-subtle ${cornerSpace ? "pr-10" : ""}`}>
        <Badge tone="outline">{formatLabel(t.format)}</Badge>
        {t.teamSize > 1 && <Badge tone="outline">{`${t.teamSize}v${t.teamSize}`}</Badge>}
        {t.visibility !== "PUBLIC" && <Badge tone="neutral">{visibilityLabel(t.visibility)}</Badge>}
        <span className="ml-auto tabular-nums">
          {players} {unit}{players === 1 ? "" : "s"} · <time dateTime={t.createdAt.toISOString()}>{dateFmt.format(t.createdAt)}</time>
        </span>
      </div>
    </Link>
  );
}
