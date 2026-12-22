import { currentUser } from "@/lib/auth/server";
import { ButtonLink } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { LaurelMark } from "@/components/atoms/LaurelMark";
import { SampleBracket } from "@/components/organisms/SampleBracket";

// Icon paths (24×24, stroked) for the feature cards.
const icons = {
  bracket: "M4 5h5v4H4zM4 15h5v4H4zM9 7h3v10H9M12 12h3M15 10h5v4h-5z",
  seed: "M12 3l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z",
  live: "M13 2 4 14h7l-1 8 9-12h-7z",
  report: "M9 12l2 2 4-4M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  series: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
};

const features: { title: string; body: string; icon: keyof typeof icons }[] = [
  { icon: "bracket", title: "Four formats", body: "Single and double elimination, round robin and Swiss, with live standings." },
  { icon: "seed", title: "Smart seeding", body: "Top seeds are kept apart and byes are handled automatically." },
  { icon: "live", title: "Live for everyone", body: "Results and sign-ups appear on every screen within seconds, no refreshing." },
  { icon: "report", title: "Players report, you confirm", body: "Players send in their own scores. Nothing counts until you approve it." },
  { icon: "series", title: "Best-of series", body: "Single games or best of 3, 5 or 7, with a longer final if you like." },
  { icon: "phone", title: "Made for phones", body: "Follow the bracket round by round, and swipe between rounds." },
];

const steps = [
  { n: "01", title: "Name it", body: "Pick a game, a format and how long matches are." },
  { n: "02", title: "Add players", body: "Paste a list, or share a sign-up link and let players add themselves." },
  { n: "03", title: "Play it out", body: "Start the bracket and report scores until a champion is crowned." },
];

export default async function Home() {
  const signedIn = !!(await currentUser());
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

      {/* Features */}
      <section>
        <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Everything a bracket needs</h2>
        <p className="mt-3 max-w-xl text-muted">Nothing it doesn&apos;t. Built for organizers who&apos;d rather be running the event.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
