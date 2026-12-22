import Link from "next/link";
import { currentUser } from "@/lib/auth/server";
import { ButtonLink } from "../atoms/Button";
import { LaurelMark, LaurelTile } from "../atoms/LaurelMark";
import { NavLink } from "../molecules/NavLink";
import { SeasonalSwitch, ThemePicker, ThemeToggle } from "../molecules/ThemeToggle";
import { UserMenu } from "./UserMenu";

export async function SiteHeader() {
  const signedIn = !!(await currentUser());
  return (
    <header className="print:hidden sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/70">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:gap-3">
        <Link href="/" className="group mr-1 flex items-center gap-2.5 rounded-lg font-display text-xl font-semibold tracking-tight text-ink">
          <LaurelTile />
          {/* On phones the tile alone, so the header fits Tournaments and Players. */}
          <span className="sr-only sm:not-sr-only">Laurel</span>
          {/* The season's emoji (CSS, see globals.css). Hidden on phones, where the header is full. */}
          <span aria-hidden className="season-mark hidden sm:inline" />
        </Link>
        <NavLink href="/tournaments" exact>
          Tournaments
        </NavLink>
        <NavLink href="/players">Players</NavLink>
        {/* On phones this lives in the account menu instead. */}
        {signedIn && (
          <span className="hidden sm:contents">
            <NavLink href="/dashboard">My tournaments</NavLink>
          </span>
        )}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ButtonLink href="/tournaments/new" size="sm" aria-label="New tournament">
            <span aria-hidden className="text-base leading-none">
              +
            </span>
            <span className="hidden sm:inline">New tournament</span>
          </ButtonLink>
          {/* On phones the theme switch is in the footer, to keep the header on one line. */}
          <span className="hidden sm:contents">
            <ThemeToggle />
          </span>
          <UserMenu />
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const links = [
    { href: "/tournaments", label: "Browse tournaments" },
    { href: "/players", label: "Players" },
    { href: "/tournaments/new", label: "Create a tournament" },
    { href: "/dashboard", label: "My tournaments" },
  ];
  return (
    <footer className="print:hidden border-t border-line py-10">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 text-sm sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg font-display text-lg font-semibold text-ink">
            <LaurelTile className="h-7 w-7" /> Laurel
          </Link>
          <p className="mt-2 max-w-xs text-subtle">Free tournament brackets for any game or sport. Where champions are crowned.</p>
          <nav aria-label="Footer" className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded text-muted transition-colors hover:text-ink">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <SeasonalSwitch />
            <ThemePicker />
          </div>
          <p className="text-xs text-subtle">© {new Date().getFullYear()} Laurel</p>
        </div>
      </div>
    </footer>
  );
}
