import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { currentAccount } from "@/lib/access";
import { buildProfile, type ProfileTournament } from "@/lib/profile";
import { medalClass } from "@/lib/medals";
import { Card } from "@/components/atoms/Card";
import { EmptyState } from "@/components/molecules/EmptyState";
import { SectionHeading } from "@/components/molecules/SectionHeading";
import { StatusBadge } from "@/components/molecules/StatusBadge";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ name: string }> };

const MAX_TOURNAMENTS = 40;

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw).trim().slice(0, 100);
  } catch {
    return "";
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = decode((await params).name);
  // Profiles are matched by name, so they stay out of search engines.
  return { title: name ? `${name} · Player` : "Player", robots: { index: false, follow: true } };
}

/**
 * The tournaments this name played in, newest first: public ones, plus unlisted and private ones the
 * visitor organizes (owner or co-organizer).
 */
async function findTournaments(name: string): Promise<ProfileTournament[]> {
  const db = getDb();
  const account = await currentAccount();
  const ids = await db.$queryRaw<{ id: string }[]>`
    SELECT t.id FROM "Tournament" t
    WHERE (
      t.visibility = 'PUBLIC'
      OR t."ownerId" = ${account?.id ?? ""}
      OR t.id IN (SELECT h."tournamentId" FROM "TournamentHelper" h WHERE h.email = ${account?.email || "-"})
    )
    AND EXISTS (
      SELECT 1 FROM "Participant" p
      WHERE p."tournamentId" = t.id
      AND (
        (t."teamSize" = 1 AND lower(trim(p.name)) = lower(${name}))
        OR (t."teamSize" > 1 AND EXISTS (SELECT 1 FROM unnest(p.members) m WHERE lower(trim(m)) = lower(${name})))
      )
    )
    ORDER BY t."createdAt" DESC
    LIMIT ${MAX_TOURNAMENTS}`;
  if (ids.length === 0) return [];
  return db.tournament.findMany({
    where: { id: { in: ids.map((r) => r.id) } },
    select: {
      id: true,
      name: true,
      game: true,
      format: true,
      status: true,
      teamSize: true,
      createdAt: true,
      participants: { select: { id: true, name: true, members: true, seed: true } },
      matches: {
        select: {
          participant1Id: true,
          participant2Id: true,
          score1: true,
          score2: true,
          winnerId: true,
          status: true,
          bye: true,
          bracket: true,
          round: true,
          nextMatchId: true,
          group: true,
          mvp: true,
        },
      },
    },
  });
}

function Stat({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <Card padding="none" className="px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-subtle">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-muted">{detail}</p>}
    </Card>
  );
}

export default async function PlayerPage({ params }: Props) {
  const name = decode((await params).name);
  const profile = name ? buildProfile(name, await findTournaments(name)) : null;

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl">
        <EmptyState
          title={name ? `No tournaments for “${name}” yet` : "Player not found"}
          body="Profiles show public tournaments a player has entered under this name."
          action={
            <Link href="/tournaments" className="text-sm font-medium text-accent-ink hover:underline">
              Browse tournaments
            </Link>
          }
        />
      </div>
    );
  }

  const { totals } = profile;
  const decided = totals.wins + totals.losses;
  const winRate = decided > 0 ? Math.round((totals.wins / decided) * 100) : null;
  const best = profile.rows.filter((r) => r.place !== null).sort((a, b) => a.place! - b.place!)[0];

  return (
    <div className="rise-in space-y-10">
      <header className="flex flex-wrap items-center gap-5">
        <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-accent-tint font-display text-4xl font-semibold text-accent-tint-ink">
          {profile.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-subtle">Player</p>
          <h1 className="truncate font-display text-4xl font-semibold text-ink sm:text-5xl">{profile.name}</h1>
          {profile.games.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-1.5">
              {profile.games.slice(0, 5).map((g) => (
                <span key={g.game} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
                  {g.game} <span className="text-subtle">· {g.events}</span>
                </span>
              ))}
            </p>
          )}
        </div>
      </header>

      <section aria-label="Career stats" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Tournaments" value={totals.events} detail={totals.finished < totals.events ? `${totals.finished} finished` : undefined} />
        <Stat label="Titles" value={totals.titles} detail={totals.titles ? "🏆".repeat(Math.min(totals.titles, 5)) : undefined} />
        <Stat label="Podiums" value={totals.podiums} detail="Top 3 finishes" />
        <Stat label="Record" value={`${totals.wins}–${totals.losses}`} detail={[totals.draws ? `${totals.draws} drawn` : null, winRate !== null ? `${winRate}% won` : null].filter(Boolean).join(" · ") || undefined} />
        <Stat label="MVPs" value={totals.mvps} detail={totals.finalsMvps ? `${totals.finalsMvps} in a final` : "Player of the match"} />
        <Stat label="Best finish" value={best?.placeLabel ?? "–"} detail={best ? best.name : undefined} />
      </section>

      <section>
        <SectionHeading title="Tournaments" count={profile.rows.length} description="Newest first." />
        <Card padding="none" radius="2xl" className="overflow-hidden">
          <ol className="divide-y divide-line">
            {profile.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/tournaments/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-canvas sm:flex-nowrap">
                  <span className="w-20 shrink-0">
                    {r.place !== null ? (
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${medalClass(r.place)}`}>{r.placeLabel}</span>
                    ) : (
                      <StatusBadge status={r.status} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{r.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {[r.game, r.team && `with ${r.team}`, r.date.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-sm tabular-nums text-muted">
                    {r.mvps > 0 && (
                      <span className="font-medium text-ink">
                        <span aria-hidden className="text-amber-500">★ </span>
                        {r.mvps} MVP{r.mvps === 1 ? "" : "s"}
                      </span>
                    )}
                    <span>
                      {r.wins}–{r.losses}
                      {r.draws ? `–${r.draws}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <p className="mt-3 text-sm text-subtle">
          Everyone entered as “{profile.name}” counts here, so two players sharing a name share a profile.
          {profile.rows.length >= MAX_TOURNAMENTS ? ` Showing the latest ${MAX_TOURNAMENTS} tournaments.` : ""}
        </p>
      </section>
    </div>
  );
}
