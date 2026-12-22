import type { Metadata } from "next";
import type { TournamentStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { currentAccount } from "@/lib/access";
import { ButtonLink } from "@/components/atoms/Button";
import { EmptyState } from "@/components/molecules/EmptyState";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SectionHeading } from "@/components/molecules/SectionHeading";
import { TournamentCard } from "@/components/organisms/TournamentCard";
import { DeleteTournamentButton } from "@/components/molecules/DeleteTournamentButton";
import { matchProgress } from "@/lib/progress";
import { championNames } from "@/lib/champions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My tournaments", robots: { index: false } };

// Live first: those are the ones that need scores reported.
const GROUPS: { status: TournamentStatus; title: string }[] = [
  { status: "IN_PROGRESS", title: "Live" },
  { status: "DRAFT", title: "Drafts" },
  { status: "COMPLETED", title: "Completed" },
];

/** Every tournament the signed-in user organizes, including unlisted and private ones. */
export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/sign-in?next=/dashboard");

  const include = { _count: { select: { participants: true, players: true } } } as const;
  const [tournaments, helping] = await Promise.all([
    getDb().tournament.findMany({ where: { ownerId: account.id }, orderBy: { updatedAt: "desc" }, include }),
    // Tournaments someone else added this account to as a co-organizer.
    account.email
      ? getDb().tournament.findMany({ where: { helpers: { some: { email: account.email } }, NOT: { ownerId: account.id } }, orderBy: { updatedAt: "desc" }, include })
      : Promise.resolve([]),
  ]);
  const [progress, champions] = await Promise.all([
    matchProgress(getDb(), [...tournaments, ...helping].filter((t) => t.status === "IN_PROGRESS").map((t) => t.id)),
    championNames(getDb(), [...tournaments, ...helping]),
  ]);
  const count = (t: (typeof tournaments)[number]) => (t.teamSize > 1 && t.teamMode !== "SQUADS" ? t._count.players : t._count.participants);
  const unit = (t: (typeof tournaments)[number]) => (t.teamSize > 1 && t.teamMode === "SQUADS" ? "team" : "player") as "team" | "player";

  const newButton = <ButtonLink href="/tournaments/new">New tournament</ButtonLink>;

  return (
    <div>
      <PageHeader title="My tournaments" description="Everything you organize, including unlisted and private ones." actions={newButton} />

      {helping.length > 0 && (
        <section className="mb-10">
          <SectionHeading title="Helping with" count={helping.length} description="Tournaments you co-organize: you can run them (scores, check-in, sign-ups), and the owner keeps the settings." />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {helping.map((t) => (
              <li key={t.id}>
                <TournamentCard tournament={t} players={count(t)} unit={unit(t)} mine={false} progress={progress.get(t.id)} champion={champions.get(t.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {tournaments.length === 0 ? (
        <EmptyState
          title="You haven't made a tournament yet"
          body="Create one in a minute, then share the link with your players."
          action={
            <ButtonLink href="/tournaments/new" variant="accent">
              Create a tournament
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-10">
          {GROUPS.map(({ status, title }) => {
            const group = tournaments.filter((t) => t.status === status);
            if (group.length === 0) return null;
            return (
              <section key={status}>
                <SectionHeading title={title} count={group.length} />
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((t) => (
                    <li key={t.id} className="relative">
                      <TournamentCard
                        cornerSpace
                        tournament={t}
                        players={t.teamSize > 1 && t.teamMode !== "SQUADS" ? t._count.players : t._count.participants}
                  unit={t.teamSize > 1 && t.teamMode === "SQUADS" ? "team" : "player"}
                        mine={false}
                        progress={progress.get(t.id)}
                        champion={champions.get(t.id)}
                      />
                      <DeleteTournamentButton id={t.id} name={t.name} className="absolute right-3.5 bottom-3.5" />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
