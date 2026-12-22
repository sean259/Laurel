import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { canView, currentAccount, roleIn } from "@/lib/access";
import { accentStyle, findAccent } from "@/lib/accents";
import { formatLabel } from "@/lib/formats";
import { computePlacements } from "@/lib/placements";
import { computeStandings } from "@/lib/standings";
import { groupName, groupTables } from "@/lib/groups";
import { finalsMvp } from "@/lib/mvp";
import { overlayView, scoreboardMatch } from "@/lib/overlay";
import { roundName } from "@/lib/round-name";
import { matchBestOf } from "@/lib/series";
import { tally } from "@/lib/series-games";
import { tournamentVersion } from "@/lib/version";
import { LaurelMark } from "@/components/atoms/LaurelMark";
import { LiveRefresh } from "@/components/molecules/LiveRefresh";
import { Bracket } from "@/components/organisms/Bracket";
import { Standings } from "@/components/organisms/Standings";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "Stream overlay",
  robots: { index: false, follow: false },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Hides the site around the overlay and makes the page see-through, so OBS (or any streaming app's
 * browser source) shows only the overlay. Dark theme, so the bracket and tables read on video.
 */
const chrome = (solid: boolean) => `
  html, body { background: ${solid ? "#09090b" : "transparent"} !important; overflow: hidden; }
  body > *:not(main) { display: none !important; }
  main#main { max-width: none !important; padding: 0 !important; margin: 0 !important; }
`;
const darkScript = `document.documentElement.dataset.theme = "dark";`;

/** A stream overlay for OBS: scoreboard, bracket, standings or results, updating by itself. */
export default async function OverlayPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const db = getDb();
  const t = await db.tournament.findUnique({
    where: { id },
    include: {
      participants: {
        orderBy: { seed: "asc" },
        select: { id: true, name: true, seed: true, members: true },
      },
      matches: { orderBy: [{ round: "asc" }, { position: "asc" }] },
      _count: { select: { players: true } },
    },
  });
  if (
    !t ||
    !canView(
      t,
      t.visibility === "PRIVATE"
        ? await roleIn(t, await currentAccount())
        : null,
    )
  )
    notFound();

  const solid = one(query.bg) === "solid";
  const zoom = Math.min(2, Math.max(0.5, Number(one(query.zoom)) || 1));
  const hasStandings =
    t.format === "ROUND_ROBIN" || t.format === "SWISS" || t.format === "GROUPS";
  let view = overlayView(one(query.view));
  if (view === "auto")
    view =
      t.status === "DRAFT"
        ? "auto"
        : t.status === "COMPLETED"
          ? "results"
          : "scoreboard";
  if (view === "standings" && !hasStandings) view = "bracket";

  const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
  const teamGame = t.teamSize > 1;
  const live =
    t.status !== "COMPLETED" ? await tournamentVersion(db, id) : null;
  const details = [t.game, formatLabel(t.format)].filter(Boolean).join(" · ");

  let content: React.ReactNode;
  if (
    t.status === "DRAFT" ||
    (view !== "bracket" && view !== "standings" && t.matches.length === 0)
  ) {
    const count =
      teamGame && t.teamMode !== "SQUADS"
        ? t._count.players
        : t.participants.length;
    content = (
      <div className="grid h-screen place-items-center">
        <div className="rounded-[2rem] border border-white/10 bg-zinc-950/85 px-20 py-14 text-center shadow-2xl backdrop-blur">
          <LaurelMark className="mx-auto h-16 w-16 text-accent" />
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.35em] text-accent">
            Starting soon
          </p>
          <h1 className="mt-3 font-display text-7xl font-semibold text-white">
            {t.name}
          </h1>
          <p className="mt-4 text-2xl text-zinc-400">
            {details} · {count}{" "}
            {teamGame && t.teamMode !== "SQUADS"
              ? "players"
              : teamGame
                ? "teams"
                : "players"}
          </p>
        </div>
      </div>
    );
  } else if (view === "scoreboard") {
    const m = scoreboardMatch(t.matches, one(query.match));
    if (!m) {
      content = null;
    } else {
      const bestOf = matchBestOf(t, m, t.matches);
      const done = m.status === "COMPLETED";
      // A series played game by game shows its running score.
      const [g1, g2] = tally(m.games);
      const live = !done && m.games.length > 0;
      const side = (
        pid: string | null,
        score: number | null,
        right: boolean,
      ) => {
        const p = t.participants.find((x) => x.id === pid);
        const won = done && pid === m.winnerId;
        const lost = done && !won;
        return (
          <div
            className={`flex min-w-0 flex-1 items-center gap-6 px-8 py-6 ${right ? "flex-row-reverse text-right" : ""} ${lost ? "opacity-55" : ""}`}
          >
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10 font-display text-3xl font-semibold text-white">
              {p?.seed ?? "–"}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className="flex items-center gap-3 truncate font-display text-5xl font-semibold text-white"
                style={right ? { justifyContent: "flex-end" } : undefined}
              >
                <span className="truncate">{p?.name ?? "TBD"}</span>
                {won && (
                  <span className="shrink-0 rounded-full bg-amber-400 px-3 py-1 font-sans text-base font-bold uppercase tracking-wider text-zinc-950">
                    Winner
                  </span>
                )}
              </p>
              {teamGame && p && p.members.length > 0 && (
                <p className="mt-1 truncate text-xl text-zinc-400">
                  {p.members.join(" · ")}
                </p>
              )}
            </div>
            <span
              className={`w-24 shrink-0 text-center font-display text-7xl font-semibold tabular-nums ${won ? "text-amber-400" : "text-white"}`}
            >
              {score ?? "0"}
            </span>
          </div>
        );
      };
      content = (
        <div className="flex h-screen flex-col justify-end px-16 pb-14">
          <div className="mx-auto w-full max-w-[1500px]">
            <div className="mx-auto flex w-fit items-center gap-3 rounded-t-2xl bg-accent px-6 py-2 text-lg font-semibold text-on-accent">
              <span>{t.name}</span>
              <span aria-hidden className="opacity-60">
                ·
              </span>
              <span>{roundName(m, t.matches, t.format)}</span>
              {bestOf > 1 && (
                <>
                  <span aria-hidden className="opacity-60">
                    ·
                  </span>
                  <span>Best of {bestOf}</span>
                </>
              )}
            </div>
            <div className="flex items-stretch overflow-hidden rounded-[1.75rem] border border-white/10 bg-zinc-950/90 shadow-2xl backdrop-blur">
              {side(m.participant1Id, done ? m.score1 : live ? g1 : null, false)}
              <div className="flex w-28 shrink-0 flex-col items-center justify-center border-x border-white/10 bg-white/5">
                {live ? (
                  <>
                    <span className="text-xs font-bold uppercase tracking-widest text-accent">Game</span>
                    <span className="font-display text-4xl font-semibold leading-none text-white">{m.games.length + 1}</span>
                  </>
                ) : (
                  <span className="font-display text-3xl font-semibold text-zinc-400">{done ? "FT" : "VS"}</span>
                )}
                {done && m.mvp && (
                  <span className="mt-1 px-2 text-center text-xs font-semibold leading-tight text-amber-400">
                    ★ {m.mvp}
                  </span>
                )}
              </div>
              {side(m.participant2Id, done ? m.score2 : live ? g2 : null, true)}
            </div>
          </div>
        </div>
      );
    }
  } else if (view === "results") {
    const placements = computePlacements(
      t.format,
      t.participants.map((p) => p.id),
      t.matches,
    );
    if (placements.length === 0) {
      content = null;
    } else {
      const [first, ...rest] = placements;
      const mvp = teamGame ? finalsMvp(t.matches) : null;
      content = (
        <div className="grid h-screen place-items-center">
          <div className="w-[1100px] rounded-[2rem] border border-white/10 bg-zinc-950/90 p-14 text-center shadow-2xl backdrop-blur">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-accent">
              {t.name}
            </p>
            <p className="mt-8 text-xl font-semibold uppercase tracking-[0.3em] text-amber-400">
              🏆 Champion
            </p>
            <h1 className="mt-3 font-display text-8xl font-semibold text-white">
              {first.participantIds.map((pid) => names[pid]).join(" & ")}
            </h1>
            {mvp && (
              <p className="mt-4 text-2xl text-zinc-300">
                <span className="text-amber-400">★</span> Finals MVP: {mvp}
              </p>
            )}
            <ol className="mx-auto mt-10 max-w-3xl divide-y divide-white/10 text-left">
              {rest.slice(0, 4).map((p) => (
                <li key={p.from} className="flex items-center gap-6 py-4">
                  <span className="w-28 shrink-0 text-xl font-semibold text-zinc-400">
                    {p.label}
                  </span>
                  <span className="truncate text-3xl font-medium text-white">
                    {p.participantIds.map((pid) => names[pid]).join(", ")}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      );
    }
  } else {
    // Bracket or standings, on a dark panel.
    content = (
      <div className="p-10">
        <div className="rounded-[2rem] border border-white/10 bg-zinc-950/90 p-10 shadow-2xl backdrop-blur">
          <div className="mb-8 flex items-baseline justify-between gap-6">
            <h1 className="font-display text-5xl font-semibold text-white">
              {t.name}
            </h1>
            <p className="text-xl text-zinc-400">{details}</p>
          </div>
          {view === "standings" ? (
            // Tables are drawn for reading up close; on a stream they need to be bigger.
            <div style={{ zoom: 1.5 }}>
              {t.format === "GROUPS" ? (
                <div className="grid gap-8 lg:grid-cols-2">
                  {groupTables(
                    t.participants.map((p) => p.id),
                    t.matches,
                  ).map((g) => (
                    <div key={g.group}>
                      <h2 className="mb-3 font-display text-2xl font-semibold text-white">
                        {groupName(g.group)}
                      </h2>
                      <Standings
                        standings={g.standings}
                        names={names}
                        showBuchholz={false}
                        entryLabel={teamGame ? "Team" : "Player"}
                        advance={t.advancePerGroup}
                        caption={`${groupName(g.group)} standings`}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <Standings
                  standings={computeStandings(
                    t.participants.map((p) => p.id),
                    t.matches,
                    t.format,
                  )}
                  names={names}
                  showBuchholz={t.format === "SWISS"}
                  entryLabel={teamGame ? "Team" : "Player"}
                />
              )}
            </div>
          ) : (
            <div style={{ zoom: 1.4 }}>
              <Bracket
                matches={t.matches}
                names={names}
                format={t.format}
                series={{ bestOf: t.bestOf, finalsBestOf: t.finalsBestOf }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-accent={findAccent(t.accent) ? "" : undefined}
      style={{ ...accentStyle(t.accent), zoom }}
      className="text-white"
    >
      <style>{chrome(solid)}</style>
      <script dangerouslySetInnerHTML={{ __html: darkScript }} />
      {content}
      {live && (
        <LiveRefresh tournamentId={t.id} version={live.version} every={5000} />
      )}
    </div>
  );
}
