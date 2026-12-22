import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { canView, currentAccount, roleIn } from "@/lib/access";
import { formatLabel, visibilityLabel } from "@/lib/formats";
import { computeStandings, findChampion, findRunnerUp, findThirdPlace } from "@/lib/standings";
import { groupName, groupTables } from "@/lib/groups";
import { swissRoundCount } from "@/lib/swiss";
import { teamCount } from "@/lib/teams";
import { isSquads, minPlayers } from "@/lib/validation";
import { ButtonLink } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { ActionButton } from "@/components/molecules/ActionButton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ShareButton } from "@/components/molecules/ShareButton";
import { SectionHeading } from "@/components/molecules/SectionHeading";
import { Bracket } from "@/components/organisms/Bracket";
import { RegistrationPanel } from "@/components/organisms/RegistrationPanel";
import { LocalTime } from "@/components/molecules/LocalTime";
import { signupState } from "@/lib/signups";
import { OG_IMAGE } from "@/lib/site";
import { PlayerProvider, type SlimMatch } from "@/components/organisms/PlayerContext";
import { PlayerLinks } from "@/components/organisms/PlayerLinks";
import { CheckInPanel } from "@/components/organisms/CheckInPanel";
import { FinalPlacements } from "@/components/organisms/FinalPlacements";
import { EntryFees } from "@/components/organisms/EntryFees";
import { SeedingControl } from "@/components/organisms/SeedingControl";
import { accentStyle, findAccent } from "@/lib/accents";
import { bannerUrl } from "@/lib/banner";
import { DownloadResultsButton } from "@/components/molecules/DownloadResultsButton";
import { siteOrigin } from "@/lib/origin";
import { RulesAndPrizes } from "@/components/organisms/RulesAndPrizes";
import { Announcement } from "@/components/organisms/Announcement";
import { Waitlist } from "@/components/organisms/Waitlist";
import { Helpers } from "@/components/organisms/Helpers";
import { RunAgainButton } from "@/components/molecules/RunAgainButton";
import { computePlacements } from "@/lib/placements";
import { FreeAgents } from "@/components/organisms/FreeAgents";
import { freeAgents, MAX_SUBS, shortTeams } from "@/lib/squads";
import { UpNext } from "@/components/organisms/UpNext";
import { LiveRefresh } from "@/components/molecules/LiveRefresh";
import { bestOfLabel } from "@/lib/series";
import { tournamentVersion } from "@/lib/version";
import { PlayerPool, SeedList, TeamGrid } from "@/components/organisms/Roster";
import { ReportsToConfirm, type PendingReport } from "@/components/organisms/ReportsToConfirm";
import { SetupChecklist, type SetupStep } from "@/components/organisms/SetupChecklist";
import { Standings } from "@/components/organisms/Standings";
import { TournamentHero } from "@/components/organisms/TournamentHero";
import { OrganizerTabs, type OrganizerTab } from "@/components/organisms/OrganizerTabs";
import { MvpBoard } from "@/components/organisms/MvpBoard";
import { StreamOverlay } from "@/components/organisms/StreamOverlay";
import { DiscordPanel } from "@/components/organisms/DiscordPanel";
import { roundName } from "@/lib/round-name";
import { finalsMvp, mvpLine, mvpTable } from "@/lib/mvp";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getDb().tournament.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      visibility: true,
      ownerId: true,
      format: true,
      game: true,
      status: true,
      teamSize: true,
      teamMode: true,
      _count: { select: { players: true, participants: true } },
    },
  });
  if (!t || !canView(t, t.visibility === "PRIVATE" ? await roleIn(t, await currentAccount()) : null)) return { title: "Tournament not found" };
  // The line under the title in link previews, e.g. "Live · Single elimination · Basketball · 2v2 · 10 players".
  const squadMode = t.teamSize > 1 && t.teamMode === "SQUADS";
  const count = t.teamSize > 1 && !squadMode ? t._count.players : t._count.participants;
  const unit = squadMode ? "team" : "player";
  const status = { DRAFT: "Upcoming", IN_PROGRESS: "Live", COMPLETED: "Completed" }[t.status];
  const description = [status, formatLabel(t.format), t.game ?? "Any game", t.teamSize > 1 ? `${t.teamSize}v${t.teamSize}` : "Solo", `${count} ${unit}${count === 1 ? "" : "s"}`].join(" · ");
  return {
    title: t.name,
    description,
    openGraph: {
      title: t.name,
      description,
      siteName: "Laurel",
      type: "website",
      // Nested metadata replaces the layout's openGraph as a whole, so the picture is repeated here.
      images: [OG_IMAGE],
    },
    // Unlisted and private tournaments stay out of search engines.
    ...(t.visibility !== "PUBLIC" && { robots: { index: false, follow: false } }),
  };
}

/** The seeding editor for organizers; everyone else just sees the list. */
function Seeding({ canManage, tournamentId, entries, children }: { canManage: boolean; tournamentId: string; entries: { id: string; name: string; detail?: string }[]; children: React.ReactNode }) {
  return canManage ? (
    <SeedingControl tournamentId={tournamentId} entries={entries}>
      {children}
    </SeedingControl>
  ) : (
    <>{children}</>
  );
}

export default async function TournamentPage({ params }: Props) {
  const db = getDb();
  const { id } = await params;
  const tournament = await db.tournament.findUnique({
    where: { id },
    include: {
      // Key hashes stay on the server.
      participants: { orderBy: { seed: "asc" }, omit: { playerKey: true } },
      matches: { orderBy: [{ round: "asc" }, { position: "asc" }] },
      players: { orderBy: { createdAt: "asc" }, omit: { playerKey: true } },
      waitlist: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, members: true } },
      helpers: { orderBy: { createdAt: "asc" }, select: { email: true } },
    },
  });
  if (!tournament) notFound();
  const role = await roleIn(tournament, await currentAccount());
  if (!canView(tournament, role)) notFound(); // private: don't reveal that it exists
  // Owner and co-organizers run the event; settings, deleting and helpers stay with the owner.
  const canManage = role !== null;
  const isOwner = role === "owner";

  const { format, matches, status, teamSize, players, participants } = tournament;
  const teamGame = teamSize > 1;
  const squads = isSquads(tournament); // whole teams sign up together
  const teams = teamGame && !squads; // random teams: players wait in a pool to be mixed
  const mixed = teams && participants.length > 0;
  const squadPlayers = squads ? participants.reduce((n, p) => n + p.members.length, 0) : 0;
  // Squads: teams still short of players, and people signed up without a team.
  const short = squads ? shortTeams(participants, teamSize) : [];
  const agents = squads && status === "DRAFT" ? freeAgents(players, participants).map((p) => ({ name: p.name, role: p.role })) : [];
  const playerCount = teams ? players.length : participants.length;
  const signups = signupState(tournament, playerCount);
  const signupsOpen = signups === "open";
  const needed = minPlayers(teamSize);
  const canStart = participants.length >= 2;
  const ids = participants.map((p) => p.id);
  const placements = status === "COMPLETED" ? computePlacements(format, ids, matches) : [];
  const names = Object.fromEntries(participants.map((p) => [p.id, p.name]));
  const champion = status === "COMPLETED" ? findChampion(format, ids, matches) : null;
  const hasStandings = format === "ROUND_ROBIN" || format === "SWISS";
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const played = matches.filter((m) => m.status === "COMPLETED" && !m.bye).length;
  const total = matches.filter((m) => !m.bye).length;
  let progress: { value: number; label: string } | null = null;
  if (status === "IN_PROGRESS" && total > 0) {
    if (format === "SWISS") {
      // Swiss rounds are generated one at a time, so measure finished rounds plus the share of the current one.
      const rounds = swissRoundCount(ids.length);
      const round = Math.max(...matches.map((m) => m.round));
      const current = matches.filter((m) => m.round === round && !m.bye);
      const currentDone = current.filter((m) => m.status === "COMPLETED").length;
      const share = current.length > 0 ? currentDone / current.length : 0;
      progress = { value: Math.min(1, (round - 1 + share) / rounds), label: `Round ${round} of ${rounds}` };
    } else {
      progress = { value: played / total, label: `${played} of ${total} ${total === 1 ? "match" : "matches"} played` };
    }
  }

  // Results players sent in, waiting for the organizer (only meaningful while the match is ready).
  const pendingReports: PendingReport[] = canManage
    ? matches.flatMap((m) =>
        m.status === "READY" && m.reportedScore1 !== null && m.reportedScore2 !== null && m.participant1Id && m.participant2Id
          ? [{ matchId: m.id, p1: names[m.participant1Id], p2: names[m.participant2Id], score1: m.reportedScore1, score2: m.reportedScore2, by: m.reportedBy ?? "A player", at: (m.reportedAt ?? new Date()).toISOString() }]
          : [],
      )
    : [];

  // Finished tournaments don't change, so only the others poll for live updates.
  const live = status !== "COMPLETED" ? await tournamentVersion(db, id) : null;
  const shareable = tournament.visibility !== "PRIVATE";

  // Organizer: who can report results (has a personal link). Names only; key hashes stay here.
  const linkPlayers = canManage && shareable
    ? await (async () => {
        const where = { tournamentId: id, playerKey: { not: null } };
        const withKey = teams
          ? await db.player.findMany({ where, select: { name: true } })
          : await db.participant.findMany({ where, select: { name: true } });
        const has = new Set(withKey.map((p) => p.name));
        return (teams ? players : participants).map((p) => ({ name: p.name, hasLink: has.has(p.name) }));
      })()
    : [];

  const slimMatches: SlimMatch[] = matches.map((m) => ({
    id: m.id,
    bracket: m.bracket,
    round: m.round,
    group: m.group,
    p1: m.participant1Id,
    p2: m.participant2Id,
    s1: m.score1,
    s2: m.score2,
    winnerId: m.winnerId,
    status: m.status,
    bye: m.bye,
    at: m.scheduledAt?.toISOString() ?? null,
    place: m.location,
  }));

  const { bestOf, finalsBestOf } = tournament;
  const finalsApply = format === "SINGLE_ELIMINATION" || format === "DOUBLE_ELIMINATION" || format === "GROUPS";
  const groups = format === "GROUPS";
  const knockout = format === "SINGLE_ELIMINATION" || groups;
  const matchLength =
    bestOf > 1 || (finalsBestOf && finalsApply)
      ? [bestOfLabel(bestOf) + (finalsBestOf && finalsApply && finalsBestOf !== bestOf ? ` · final Bo${finalsBestOf}` : "")]
      : [];

  const facts = [
    formatLabel(format),
    tournament.game ?? "Any game",
    teamGame ? `${teamSize}v${teamSize}${squads ? " squads" : ""}` : "Solo",
    ...matchLength,
    ...(groups ? [`${tournament.groupCount} groups · ${tournament.advancePerGroup === 1 ? "winners" : `top ${tournament.advancePerGroup}`} go through`] : []),
    ...(knockout && tournament.thirdPlace ? ["Third-place match"] : []),
    squads
      ? `${plural(participants.length, "team")} · ${plural(squadPlayers, "player")}`
      : plural(playerCount, "player") + (mixed ? ` · ${plural(participants.length, "team")}` : ""),
    ...(tournament.visibility === "PUBLIC" ? [] : [visibilityLabel(tournament.visibility)]),
  ];

  // Entry fees: who has paid is per team (squads, solo) or per player (random teams).
  const feeEntries = (teams ? players : participants).map((p) => ({ name: p.name, paid: p.paid }));
  const unpaid = tournament.entryFee ? feeEntries.filter((e) => !e.paid).length : 0;
  const startButton = (
    <ActionButton
      url={`/api/tournaments/${tournament.id}/start`}
      label="Start tournament"
      busyLabel="Generating bracket…"
      variant="accent"
      align="start"
      confirm={unpaid ? `${plural(unpaid, teams || !squads ? "player" : "team")} ${unpaid === 1 ? "hasn't" : "haven't"} paid the entry fee yet. Start anyway?` : undefined}
    />
  );
  const editLink = (label: string) => (
    <ButtonLink href={`/tournaments/${tournament.id}/edit`} variant="secondary" size="sm">
      {label}
    </ButtonLink>
  );

  const steps: SetupStep[] = squads
    ? [
        {
          label: "Get at least 2 squads",
          detail: `${plural(participants.length, "team")} so far${signupsOpen ? ", sign-ups are open" : ""}.`,
          done: canStart,
          action: signupsOpen ? undefined : editLink("Add squads"),
        },
        {
          label: `Fill every team (${teamSize} players each)`,
          detail:
            short.length === 0
              ? participants.length > 0
                ? "Every team is full."
                : "Teams can sign up short-handed and fill up from their invite link."
              : `Not full yet: ${short.map((s) => `${s.name} (${s.have}/${teamSize})`).join(", ")}.${agents.length ? ` ${plural(agents.length, "free agent")} can fill them.` : ""}`,
          done: canStart && short.length === 0,
        },
        { label: "Start the tournament", detail: groups ? "Sign-ups close and the groups are drawn." : `Sign-ups close and the ${formatLabel(format).toLowerCase()} bracket is generated.`, done: false, action: startButton },
      ]
    : teams
    ? [
        {
          label: `Gather at least ${needed} players`,
          detail: `${plural(players.length, "player")} so far${signupsOpen ? ", sign-ups are open" : ""}.`,
          done: players.length >= needed,
          action: signupsOpen ? undefined : editLink("Add players"),
        },
        {
          label: "Mix players into random teams",
          detail: mixed ? `${plural(participants.length, "team")} of ${teamSize}.` : `Makes ${teamCount(players.length, teamSize)} teams of ${teamSize}.`,
          done: mixed,
          action: <ActionButton url={`/api/tournaments/${tournament.id}/teams`} label="Mix teams" busyLabel="Mixing…" align="start" />,
        },
        { label: "Start the tournament", detail: "Sign-ups close and the bracket is generated.", done: false, action: startButton },
      ]
    : [
        {
          label: "Add at least 2 players",
          detail: `${plural(participants.length, "player")} so far${signupsOpen ? ", sign-ups are open" : ""}.`,
          done: canStart,
          action: signupsOpen ? undefined : editLink("Add players"),
        },
        {
          label: "Start the tournament",
          detail: groups ? "Sign-ups close and the groups are drawn." : `Sign-ups close and the ${formatLabel(format).toLowerCase()} bracket is generated.`,
          done: false,
          action: startButton,
        },
      ];

  // The page's sections, built once: organizers see them in tabs, everyone else as one page.
  const announcement = (tournament.announcement || canManage) && (
    <Announcement tournamentId={tournament.id} text={tournament.announcement} at={tournament.announcementAt?.toISOString() ?? null} canManage={canManage} />
  );
  const rules = <RulesAndPrizes rules={tournament.rules} prizes={tournament.prizes} entryFee={status === "DRAFT" ? tournament.entryFee : null} />;
  const waitlist = <Waitlist tournamentId={tournament.id} entries={tournament.waitlist} squads={squads} canManage={canManage} />;
  const fees = canManage && tournament.entryFee && (
    <EntryFees tournamentId={tournament.id} fee={tournament.entryFee} entries={feeEntries} unit={teams || !squads ? "player" : "team"} />
  );
  // Player profiles count public tournaments (and the organizer's own), so names link there.
  const profiles = tournament.visibility === "PUBLIC" || canManage;
  const rosters = teamGame ? Object.fromEntries(participants.map((p) => [p.id, p.members])) : undefined;
  const mvps = teamGame && status !== "DRAFT" ? <MvpBoard rows={mvpTable(matches, participants)} finals={finalsMvp(matches)} profiles={profiles} /> : null;

  const joinCard = !canManage && signupsOpen && (
    <Card tone="accent" className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">Sign-ups are open</h2>
        <p className="mt-1 text-sm text-muted">
          {squads ? "Sign up your team, or join as a free agent if you don’t have one." : "Add your name to play in this tournament."}
          {tournament.maxEntries !== null && ` ${tournament.maxEntries - playerCount} of ${tournament.maxEntries} spots left.`}
          {tournament.registrationClosesAt && (
            <>
              {" "}
              Closes <LocalTime iso={tournament.registrationClosesAt.toISOString()} />.
            </>
          )}
        </p>
      </div>
      <ButtonLink href={`/tournaments/${tournament.id}/join`} variant="accent">
        Join tournament
      </ButtonLink>
    </Card>
  );

  // Before the start: who's in.
  const entries = squads ? (
    <section>
      <SectionHeading
        title="Teams"
        count={participants.length}
        description={participants.length > 0 ? `Squads of ${teamSize}. Numbers are seeds, in sign-up order.${canManage ? " Use the pencil to rename a team." : ""}` : undefined}
      />
      {participants.length === 0 ? (
        <EmptyState compact title="No teams have signed up yet" body={canManage ? "Share the sign-up link or add squads in Edit." : undefined} />
      ) : (
        <Seeding tournamentId={tournament.id} canManage={canManage} entries={participants.map((p) => ({ id: p.id, name: p.name, detail: plural(p.members.length, "player") }))}>
          <TeamGrid profiles={profiles} teams={participants} canRename={canManage} starters={teamSize} needs={teamSize} roles={tournament.roles} />
        </Seeding>
      )}
      {agents.length > 0 && (
        <div className="mt-6">
          <FreeAgents
            tournamentId={tournament.id}
            agents={agents}
            teams={participants.map((p) => ({ name: p.name, have: p.members.length }))}
            teamSize={teamSize}
            maxRoster={teamSize + MAX_SUBS}
            canManage={canManage}
          />
        </div>
      )}
    </section>
  ) : teams ? (
    <>
      <section>
        <SectionHeading
          title="Teams"
          count={mixed ? participants.length : undefined}
          description={
            mixed
              ? `Random teams of ${teamSize}${tournament.roles.length ? ", balanced by role" : ""}. Numbers are seeds.${canManage ? " Use the pencil to rename a team." : ""}`
              : players.length < needed
                ? `Teams appear here once there are at least ${needed} players and they're mixed.`
                : canManage
                  ? "Mix the players to make teams."
                  : "The organizer hasn’t mixed the teams yet."
          }
          actions={canManage && mixed && <ActionButton url={`/api/tournaments/${tournament.id}/teams`} label="Re-mix teams" busyLabel="Mixing…" variant="secondary" />}
        />
        {mixed && (
          <Seeding tournamentId={tournament.id} canManage={canManage} entries={participants.map((p) => ({ id: p.id, name: p.name, detail: p.members.join(", ") }))}>
            <TeamGrid profiles={profiles} teams={participants} canRename={canManage} />
          </Seeding>
        )}
      </section>
      <section>
        <SectionHeading title="Players" count={players.length} />
        {players.length === 0 ? (
          <EmptyState compact title="No one has signed up yet" body={canManage ? "Share the sign-up link or add names in Edit." : undefined} />
        ) : (
          <PlayerPool profiles={profiles} players={players} />
        )}
      </section>
    </>
  ) : (
    <section>
      <SectionHeading title="Players" count={participants.length} description={participants.length > 0 ? "Numbers are seeds." : undefined} />
      {participants.length === 0 ? (
        <EmptyState compact title="No one has signed up yet" body={canManage ? "Share the sign-up link or add names in Edit." : undefined} />
      ) : (
        <Seeding tournamentId={tournament.id} canManage={canManage} entries={participants.map((p) => ({ id: p.id, name: p.name }))}>
          <SeedList profiles={profiles} entries={participants} />
        </Seeding>
      )}
    </section>
  );

  // After the start.
  const placementsCard = status === "COMPLETED" && (
    <FinalPlacements
      placements={placements}
      names={names}
      prizes={tournament.prizes}
      action={
        <div className="flex gap-2">
          <DownloadResultsButton
            card={{
              name: tournament.name,
              details: [tournament.game, formatLabel(format)].filter(Boolean).join(" · "),
              finishedAt: tournament.updatedAt.toISOString(),
              rows: placements.map((p) => ({ label: p.label, place: p.from, names: p.participantIds.map((pid) => names[pid] ?? "?"), prize: tournament.prizes[p.from - 1] || null })),
              url: `${await siteOrigin()}/tournaments/${tournament.id}`,
              shareable: tournament.visibility !== "PRIVATE",
              hue: findAccent(tournament.accent)?.h,
              mvp: teamGame ? mvpLine(matches, participants) : null,
            }}
          />
          <ButtonLink href={`/tournaments/${tournament.id}/results`} variant="secondary" size="sm">
            Share
          </ButtonLink>
        </div>
      }
    />
  );
  const groupsSection = groups && (
    <section>
      <SectionHeading
        title="Groups"
        description={`${tournament.advancePerGroup === 1 ? "Each group winner goes" : `The top ${tournament.advancePerGroup} of each group go`} through to the playoffs (marked ↑).`}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {groupTables(ids, matches).map((t) => (
          <div key={t.group}>
            <h3 className="mb-2 font-display text-lg font-semibold text-ink">{groupName(t.group)}</h3>
            <Standings
              standings={t.standings}
              names={names}
              showBuchholz={false}
              entryLabel={teamGame ? "Team" : "Player"}
              advance={tournament.advancePerGroup}
              caption={`${groupName(t.group)} standings, best first`}
            />
          </div>
        ))}
      </div>
    </section>
  );
  const standingsSection = hasStandings && (
    <section>
      <SectionHeading title="Standings" />
      <Standings standings={computeStandings(ids, matches, format)} names={names} showBuchholz={format === "SWISS"} entryLabel={teamGame ? "Team" : "Player"} />
    </section>
  );
  const bracket = status !== "DRAFT" && (
    <div>
      <Bracket matches={matches} names={names} format={format} series={{ bestOf, finalsBestOf }} canManage={canManage} rosters={rosters} />
      {canManage && played > 0 && (
        <p className="mt-3 text-sm text-subtle">
          Tip: click a finished match to correct or undo its result.{teamGame ? " Pick each match’s MVP under the score." : ""}
        </p>
      )}
    </div>
  );
  const startedEntries = teamGame ? (
    <section>
      <SectionHeading title="Teams" count={participants.length} />
      <TeamGrid profiles={profiles} teams={participants} showSeeds={false} canRename={canManage} starters={squads ? teamSize : undefined} />
    </section>
  ) : (
    <section>
      <SectionHeading title="Players" count={participants.length} description="Numbers are seeds." />
      <SeedList profiles={profiles} entries={participants} />
    </section>
  );

  // Organizer-only.
  const settings = canManage && (
    <>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Tournament settings</h2>
          <p className="mt-1 text-sm text-muted">
            {isOwner
              ? "Name, format, match length, sign-up limits, rules, prizes, banner, color and visibility."
              : "Only the owner can change the settings. As a co-organizer you can run sign-ups, check-in and results."}
          </p>
        </div>
        {isOwner && editLink("Edit settings")}
      </Card>
      <StreamOverlay
        url={`${await siteOrigin()}/tournaments/${tournament.id}/overlay`}
        hasStandings={hasStandings || groups}
        isPrivate={tournament.visibility === "PRIVATE"}
        matches={matches
          .filter((m) => !m.bye && m.participant1Id && m.participant2Id)
          .map((m) => ({ id: m.id, label: `${roundName(m, matches, format)}: ${names[m.participant1Id!]} vs ${names[m.participant2Id!]}${m.status === "COMPLETED" ? " (played)" : ""}` }))}
      />
      {shareable && <PlayerLinks tournamentId={tournament.id} players={linkPlayers} />}
      {isOwner && <DiscordPanel
          tournamentId={tournament.id}
          connected={tournament.discordWebhook !== null}
          results={tournament.discordResults}
          games={tournament.discordGames}
          series={bestOf > 1 || (finalsBestOf ?? 1) > 1}
        />}
      {isOwner && <Helpers tournamentId={tournament.id} emails={tournament.helpers.map((h) => h.email)} />}
    </>
  );

  const organizerTabs: OrganizerTab[] =
    status === "DRAFT"
      ? [
          {
            id: "overview",
            label: "Overview",
            content: (
              <>
                <div className="grid items-start gap-6 lg:grid-cols-2">
                  <SetupChecklist steps={steps} />
                  <RegistrationPanel
                    tournamentId={tournament.id}
                    registrationOpen={tournament.registrationOpen}
                    state={signups}
                    count={playerCount}
                    maxEntries={tournament.maxEntries}
                    closesAt={tournament.registrationClosesAt?.toISOString() ?? null}
                    teams={teams}
                    isPrivate={tournament.visibility === "PRIVATE"}
                  />
                </div>
                {rules}
              </>
            ),
          },
          {
            id: "players",
            label: squads ? "Teams" : "Players",
            badge: unpaid,
            badgeLabel: "unpaid",
            content: (
              <>
                <CheckInPanel
                  tournamentId={tournament.id}
                  open={tournament.checkInOpen}
                  unit={teams ? "player" : teamGame ? "team" : "player"}
                  entries={(teams ? players : participants).map((p) => ({ name: p.name, checkedIn: p.checkedIn }))}
                />
                {entries}
                {waitlist}
                {fees}
              </>
            ),
          },
          { id: "settings", label: "Settings", content: settings },
        ]
      : [
          {
            id: "overview",
            label: "Overview",
            content: (
              <>
                {placementsCard}
                <UpNext matches={matches} names={names} />
                {mvps}
                {rules}
                {status === "IN_PROGRESS" && (
                  <p className="text-sm text-muted">
                    Enter scores in the{" "}
                    <a href="#bracket" className="font-medium text-accent-ink underline-offset-2 hover:underline">
                      {hasStandings ? "Matches" : "Bracket"}
                    </a>{" "}
                    tab.
                  </p>
                )}
              </>
            ),
          },
          {
            id: "bracket",
            label: hasStandings ? "Matches" : "Bracket",
            content: (
              <>
                {groupsSection}
                {standingsSection}
                {bracket}
              </>
            ),
          },
          {
            id: "players",
            label: teamGame ? "Teams" : "Players",
            badge: unpaid,
            badgeLabel: "unpaid",
            content: (
              <>
                {startedEntries}
                {fees}
              </>
            ),
          },
          { id: "settings", label: "Settings", content: settings },
        ];

  return (
    <div className="rise-in space-y-10" data-accent={findAccent(tournament.accent) ? "" : undefined} style={accentStyle(tournament.accent)}>
      <TournamentHero
        name={tournament.name}
        status={status}
        facts={facts}
        progress={progress}
        champion={champion ? names[champion] : null}
        runnerUp={champion ? (names[findRunnerUp(format, ids, matches) ?? ""] ?? null) : null}
        third={champion ? (names[findThirdPlace(matches) ?? ""] ?? null) : null}
        back={canManage ? { href: "/dashboard", label: "My tournaments" } : undefined}
        banner={bannerUrl(tournament)}
        actions={
          <>
            {/* Private tournaments can only be opened by the organizer, so there's nothing to share. */}
            {tournament.visibility !== "PRIVATE" && <ShareButton title={tournament.name} variant="inverse" />}
            {isOwner && <RunAgainButton id={tournament.id} hasEntries={participants.length + players.length > 0} />}
            {role === "helper" && (
              <span className="inline-flex h-10 items-center rounded-full border border-white/25 px-4 text-sm font-medium text-white/85" title="The owner added you to help run this tournament">
                Co-organizer
              </span>
            )}
            {isOwner && (
              <ButtonLink href={`/tournaments/${tournament.id}/edit`} variant="inverse">
                Edit
              </ButtonLink>
            )}
          </>
        }
      />

      {announcement}

      {/* Players who signed up here are recognized (organizers enter scores directly). */}
      <PlayerProvider tournamentId={tournament.id} started={status !== "DRAFT"} checkInOpen={tournament.checkInOpen} enabled={!canManage && shareable} matches={slimMatches} names={names}>
        {canManage ? (
          <>
            {/* Things waiting on the organizer stay above the tabs. */}
            <ReportsToConfirm reports={pendingReports} />
            <OrganizerTabs tabs={organizerTabs} initial={status === "IN_PROGRESS" ? "bracket" : "overview"} prefixes={{ "match-": "bracket" }} />
          </>
        ) : status === "DRAFT" ? (
          <>
            {joinCard}
            {rules}
            {entries}
            {waitlist}
          </>
        ) : (
          <>
            {placementsCard}
            <UpNext matches={matches} names={names} />
            {groupsSection}
            {standingsSection}
            {bracket}
            {mvps}
            {rules}
            {teamGame && startedEntries}
          </>
        )}
      </PlayerProvider>
      {live && <LiveRefresh tournamentId={tournament.id} version={live.version} />}
    </div>
  );
}
