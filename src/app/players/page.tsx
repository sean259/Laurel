import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { buildLeaderboard, LEADER_SORTS, likePattern, type LeaderSort } from "@/lib/leaderboard";
import { playerHref, PROFILE_SELECT } from "@/lib/profile";
import { medalClass } from "@/lib/medals";
import { Button } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { Input } from "@/components/atoms/Input";
import { EmptyState } from "@/components/molecules/EmptyState";
import { PageHeader } from "@/components/molecules/PageHeader";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Players", description: "Top players across public tournaments on Laurel." };

// The leaderboard counts the newest public tournaments that have started (kept small: pages on
// the free Workers plan get 10 ms of CPU).
const COUNTED = 60;
const SHOWN = 50;

const SORT_LABELS: Record<LeaderSort, string> = { titles: "Titles", wins: "Wins", mvps: "MVPs" };

type Search = { q?: string; game?: string; sort?: string };

function href({ q, game, sort }: Search) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (game) params.set("game", game);
  if (sort && sort !== "titles") params.set("sort", sort);
  const s = params.toString();
  return s ? `/players?${s}` : "/players";
}

const chip = (active: boolean) =>
  `block whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
    active ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-muted hover:border-line-hover hover:text-ink"
  }`;

export default async function PlayersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const sort: LeaderSort = (LEADER_SORTS as readonly string[]).includes(sp.sort ?? "") ? (sp.sort as LeaderSort) : "titles";
  const db = getDb();

  // The games with the most public tournaments, for the filter.
  const games = (
    await db.tournament.groupBy({
      by: ["game"],
      where: { visibility: "PUBLIC", status: { not: "DRAFT" }, game: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { game: "desc" } },
      take: 8,
    })
  ).flatMap((g) => (g.game ? [g.game] : []));
  const game = games.find((g) => g === sp.game);

  if (q) {
    // Search: every name in public tournaments containing the text (any status).
    const found = await db.$queryRaw<{ name: string; events: number }[]>`
      WITH names AS (
        SELECT p."tournamentId" AS tid, trim(p.name) AS name
        FROM "Participant" p JOIN "Tournament" t ON t.id = p."tournamentId"
        WHERE t.visibility = 'PUBLIC' AND t."teamSize" = 1
        UNION ALL
        SELECT p."tournamentId", trim(m)
        FROM "Participant" p JOIN "Tournament" t ON t.id = p."tournamentId", unnest(p.members) AS m
        WHERE t.visibility = 'PUBLIC' AND t."teamSize" > 1
      )
      SELECT min(name) AS name, count(DISTINCT tid)::int AS events
      FROM names WHERE name ILIKE ${likePattern(q)} AND name <> ''
      GROUP BY lower(name)
      ORDER BY events DESC, lower(min(name))
      LIMIT 30`;
    return (
      <div>
        <Header q={q} />
        <p className="mb-4 text-sm text-muted" aria-live="polite">
          {found.length === 0 ? "No players found" : found.length === 30 ? "The 30 best matches" : `${found.length} found`} for “{q}” ·{" "}
          <Link href="/players" className="font-medium text-ink underline-offset-4 hover:underline">
            Back to the leaderboard
          </Link>
        </p>
        {found.length === 0 ? (
          <EmptyState compact title="No players match" body="Only players in public tournaments are listed. Check the spelling, or try part of the name." />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {found.map((p) => (
              <li key={p.name}>
                <Link href={playerHref(p.name)} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:border-line-hover">
                  <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-tint font-display font-semibold text-accent-tint-ink">
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{p.name}</span>
                  <span className="shrink-0 text-sm text-muted">
                    {p.events} {p.events === 1 ? "tournament" : "tournaments"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const tournaments = await db.tournament.findMany({
    where: { visibility: "PUBLIC", status: { not: "DRAFT" }, ...(game && { game }) },
    orderBy: { createdAt: "desc" },
    take: COUNTED,
    select: PROFILE_SELECT,
  });
  const rows = buildLeaderboard(tournaments, sort).slice(0, SHOWN);
  const showMvps = rows.some((r) => r.mvps > 0);
  // The top three get cards; the table carries on from 4th.
  const top = rows.length >= 3 ? rows.slice(0, 3) : [];
  const tableRows = rows.slice(top.length);
  const stat = (r: (typeof rows)[number]) =>
    sort === "mvps" ? `${r.mvps} MVP${r.mvps === 1 ? "" : "s"}` : sort === "wins" ? `${r.wins} win${r.wins === 1 ? "" : "s"}` : `${r.titles} title${r.titles === 1 ? "" : "s"}`;

  return (
    <div>
      <Header />
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Filter by game" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex gap-1.5">
            <li>
              <Link href={href({ sort })} aria-current={!game ? "page" : undefined} className={chip(!game)}>
                All games
              </Link>
            </li>
            {games.map((g) => (
              <li key={g}>
                <Link href={href({ game: g, sort })} aria-current={g === game ? "page" : undefined} className={chip(g === game)}>
                  {g}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Rank by" className="flex shrink-0 items-center gap-1.5 text-sm">
          <span className="mr-1 text-muted">Rank by</span>
          {LEADER_SORTS.map((s) => (
            <Link key={s} href={href({ game, sort: s })} aria-current={s === sort ? "page" : undefined} className={chip(s === sort)}>
              {SORT_LABELS[s]}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No players yet" body="Players show up here once a public tournament has started." />
      ) : (
        <>
          {top.length > 0 && (
            <ol className="mb-4 grid gap-2 sm:grid-cols-3 sm:gap-3" aria-label="Top three">
              {top.map((r, i) => (
                <li key={r.name}>
                  <Link
                    href={playerHref(r.name)}
                    className="group relative flex h-full items-center gap-4 overflow-hidden rounded-2xl border border-line bg-surface p-3 transition sm:p-4 duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg hover:shadow-elevate motion-reduce:hover:translate-y-0"
                  >
                    <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${["bg-amber-400", "bg-zinc-400", "bg-orange-400"][i]}`} />
                    <span className="relative shrink-0">
                      <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl bg-accent-tint font-display text-xl sm:h-14 sm:w-14 sm:rounded-2xl sm:text-2xl font-semibold text-accent-tint-ink">
                        {r.name.charAt(0).toUpperCase()}
                      </span>
                      <span className={`absolute -bottom-1.5 -right-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-surface px-1 text-xs font-bold tabular-nums ring-1 ${medalClass(i + 1)}`}>
                        <span className="sr-only">Rank </span>
                        {i + 1}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-xl font-semibold text-ink group-hover:text-accent-ink">{r.name}</span>
                      <span className="mt-0.5 block text-sm text-muted">
                        {stat(r)} · {r.wins}–{r.losses}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {tableRows.length > 0 && (
        <Card padding="none" radius="2xl" className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Players ranked by {SORT_LABELS[sort].toLowerCase()}</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-subtle">
              <tr>
                <th scope="col" className="w-12 px-4 py-3 text-right font-semibold">#</th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">Player</th>
                <th scope="col" className={`px-3 py-3 text-right font-semibold ${sort === "titles" ? "text-ink" : ""}`}>Titles</th>
                <th scope="col" className="hidden px-3 py-3 text-right font-semibold sm:table-cell">Podiums</th>
                <th scope="col" className={`px-3 py-3 text-right font-semibold ${sort === "wins" ? "text-ink" : ""}`}>W–L</th>
                {showMvps && <th scope="col" className={`px-3 py-3 text-right font-semibold ${sort === "mvps" ? "text-ink" : ""}`}>MVPs</th>}
                <th scope="col" className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Played</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tableRows.map((r, n) => {
                const i = n + top.length;
                return (
                <tr key={r.name} className="transition-colors hover:bg-canvas">
                  <td className="px-4 py-2.5 text-right">
                    <span className={`inline-grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums ${i < 3 ? `ring-1 ring-inset ${medalClass(i + 1)}` : "text-subtle"}`}>{i + 1}</span>
                  </td>
                  <th scope="row" className="px-3 py-2.5 text-left font-medium text-ink">
                    <Link href={playerHref(r.name)} className="underline-offset-2 hover:text-accent-ink hover:underline">
                      {r.name}
                    </Link>
                  </th>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ink">{r.titles > 0 ? `🏆 ${r.titles}` : "–"}</td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-muted sm:table-cell">{r.podiums || "–"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                    {r.wins}–{r.losses}
                  </td>
                  {showMvps && <td className="px-3 py-2.5 text-right tabular-nums text-muted">{r.mvps ? <><span aria-hidden className="text-amber-500">★ </span>{r.mvps}</> : "–"}</td>}
                  <td className="hidden px-4 py-2.5 text-right tabular-nums text-muted sm:table-cell">{r.events}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
          )}
        </>
      )}
      <p className="mt-3 text-sm text-subtle">
        Counts the {COUNTED} newest public tournaments that have started{game ? ` in ${game}` : ""}. Players are matched by name, and team results count for every player on the team.
      </p>
    </div>
  );
}

function Header({ q }: { q?: string }) {
  return (
    <>
      <PageHeader title="Players" description="The top players across public tournaments. Search for anyone to see their profile." />
      <form action="/players" role="search" className="mb-6 flex w-full gap-2 lg:max-w-md">
        <Input type="search" name="q" defaultValue={q} maxLength={60} placeholder="Search players by name" aria-label="Search players by name" className="min-w-0 flex-1" />
        <Button type="submit" variant="secondary" className="h-auto">
          Search
        </Button>
      </form>
    </>
  );
}
