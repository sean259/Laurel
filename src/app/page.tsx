import { currentUser } from "@/lib/auth/server";
import { ButtonLink } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { LaurelMark } from "@/components/atoms/LaurelMark";
import { SampleBracket } from "@/components/organisms/SampleBracket";
import { TournamentCard } from "@/components/organisms/TournamentCard";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { matchProgress } from "@/lib/progress";
import { championNames } from "@/lib/champions";

// Icon paths (24×24, stroked) for the feature cards.
const icons = {
  bracket: "M4 5h5v4H4zM4 15h5v4H4zM9 7h3v10H9M12 12h3M15 10h5v4h-5z",
  seed: "M12 3l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z",
  live: "M13 2 4 14h7l-1 8 9-12h-7z",
  report: "M9 12l2 2 4-4M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  series: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
  teams: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.5M18 20a6 6 0 0 0-3-5.2",
  chat: "M4 5h16v11H9l-5 4z M8 10h8",
  stream: "M3 6h18v12H3zM10 9.5v5l4-2.5z",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
};

const features: { title: string; body: string; icon: keyof typeof icons }[] = [
  { icon: "bracket", title: "Every format", body: "Single and double elimination, round robin, Swiss, and groups into playoffs." },
  { icon: "live", title: "Live, game by game", body: "Scores land on every screen within seconds, down to each game of a best-of series." },
  { icon: "report", title: "Players report, you confirm", body: "Players send in their own scores. Nothing counts until you approve it." },
  { icon: "teams", title: "Teams made easy", body: "Squads sign up together, or mix solo players into teams balanced by role." },
  { icon: "chat", title: "Discord built in", body: "Results, announcements and reminders post to your server by themselves." },
  { icon: "stream", title: "Ready for stream", body: "Scoreboard, bracket and standings overlays that drop straight into OBS." },
  { icon: "profile", title: "Profiles and leaderboards", body: "Every player gets a record of titles, wins and MVPs across tournaments." },
  { icon: "phone", title: "Made for phones", body: "Sign up, check in and follow the bracket round by round from any phone." },
];

const steps = [
  { n: "01", title: "Name it", body: "Pick a game, a format and how long matches are." },
  { n: "02", title: "Add players", body: "Paste a list, or share a sign-up link and let players add themselves." },
  { n: "03", title: "Play it out", body: "Start the bracket and report scores until a champion is crowned." },
];

// Order for "Happening on Laurel": live first, then open sign-ups, then just finished.
const rank = (t: { status: string; registrationOpen: boolean }) => (t.status === "IN_PROGRESS" ? 0 : t.status === "DRAFT" && t.registrationOpen ? 1 : t.status === "COMPLETED" ? 2 : 3);

export default async function Home() {
  const db = getDb();
  const [user, recent] = await Promise.all([
    currentUser(),
    db.tournament.findMany({
      where: { visibility: "PUBLIC", OR: [{ status: { not: "DRAFT" } }, { registrationOpen: true }] },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { participants: true, players: true } } },
      take: 12,
    }),
  ]);
  const signedIn = !!user;
  const showcase = recent.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
  const [progress, champions] = await Promise.all([
    matchProgress(db, showcase.filter((t) => t.status === "IN_PROGRESS").map((t) => t.id)),
    championNames(db, showcase),
  ]);
  return (
    <div className="rise-in space-y-24 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-inverse-line bg-inverse px-6 py-16 text-white sm:px-12 lg:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-accent-strong/20 blur-3xl"
        />
        <div className="relative grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-xs uppercase tracking-widest text-accent-hover">
              <LaurelMark className="h-4 w-4" /> Free tournament brackets
            </p>
            <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.05] sm:text-6xl">
              Where champions
              <br />
              are <span className="italic text-accent">crowned.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-zinc-300">
              Create a bracket in under a minute, report scores as you play, and share one live
              link with everyone.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/tournaments/new" variant="accent" size="lg">
                Create a tournament
              </ButtonLink>
              <ButtonLink href={signedIn ? "/dashboard" : "/tournaments"} variant="inverse" size="lg">
                {signedIn ? "My tournaments" : "Browse tournaments"}
              </ButtonLink>
            </div>
          </div>
          <SampleBracket />
        </div>
      </section>

      {/* Real tournaments, so the site shows itself off. */}
      {showcase.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Happening on Laurel</h2>
              <p className="mt-3 text-muted">Live brackets, open sign-ups and fresh champions.</p>
            </div>
            <Link href="/tournaments" className="rounded font-medium text-accent-ink underline-offset-4 hover:underline">
              Browse all tournaments <span aria-hidden>→</span>
            </Link>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {showcase.map((t) => (
              <li key={t.id}>
                <TournamentCard
                  tournament={t}
                  players={t.teamSize > 1 && t.teamMode !== "SQUADS" ? t._count.players : t._count.participants}
                  unit={t.teamSize > 1 && t.teamMode === "SQUADS" ? "team" : "player"}
                  mine={!!user && t.ownerId === user.id}
                  progress={progress.get(t.id)}
                  champion={champions.get(t.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Features */}
      <section>
        <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Everything a bracket needs</h2>
        <p className="mt-3 max-w-xl text-muted">Nothing it doesn&apos;t. Built for organizers who&apos;d rather be running the event.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <Card
              key={f.title}
              radius="2xl"
              className="group transition duration-200 hover:-translate-y-0.5 hover:border-accent-line hover:shadow-lg hover:shadow-elevate motion-reduce:hover:translate-y-0"
            >
              <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl bg-accent-tint text-accent-tint-ink transition-colors group-hover:bg-accent group-hover:text-on-accent">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d={icons[f.icon]} />
                </svg>
              </span>
              <h3 className="mt-4 font-semibold text-ink">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="grid gap-10 lg:grid-cols-3">
        <div>
          <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Three steps to a champion</h2>
        </div>
        <ol className="relative grid gap-8 sm:grid-cols-3 lg:col-span-2">
          {/* The line joining the steps (wide screens). */}
          <span aria-hidden className="absolute left-6 right-6 top-6 hidden h-px bg-linear-to-r from-accent-line via-line to-transparent sm:block" />
          {steps.map((s) => (
            <li key={s.n} className="relative">
              <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full border border-accent-line bg-surface font-display text-lg font-semibold text-accent-ink shadow-sm">
                {s.n}
              </span>
              <h3 className="mt-4 font-semibold text-ink">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-3xl border border-inverse-line bg-inverse px-6 py-16 text-center text-white">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-40 mx-auto h-80 w-[36rem] max-w-full rounded-full bg-accent-strong/25 blur-3xl" />
        <div className="relative">
          <LaurelMark className="mx-auto h-12 w-12 text-accent" />
          <h2 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">Ready when you are.</h2>
          <p className="mx-auto mt-3 max-w-md text-zinc-300">Free, no installs, and your players don&apos;t need an account.</p>
          <ButtonLink href="/tournaments/new" variant="accent" size="lg" className="mt-8">
            Start your first tournament
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
