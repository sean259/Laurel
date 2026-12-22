import Link from "next/link";
import type { ReactNode } from "react";
import type { TournamentStatus } from "@prisma/client";
import { Badge } from "../atoms/Badge";
import { LaurelMark } from "../atoms/LaurelMark";
import { StatusBadge } from "../molecules/StatusBadge";

/** Dark header at the top of a tournament page: name, facts, organizer actions, and the champion when done. */
export function TournamentHero({
  name,
  status,
  facts,
  progress,
  champion,
  runnerUp,
  third,
  actions,
  back = { href: "/tournaments", label: "All tournaments" },
  banner,
}: {
  name: string;
  status: TournamentStatus;
  facts: string[];
  /** 0–1 share of matches played, plus a label. */
  progress?: { value: number; label: string } | null;
  champion?: string | null;
  /** Second place, shown beside the champion. */
  runnerUp?: string | null;
  /** Third place, when a third-place match was played. */
  third?: string | null;
  actions?: ReactNode;
  back?: { href: string; label: string };
  /** The organizer's banner image URL, shown behind the header (faded into it so text stays readable). */
  banner?: string | null;
}) {
  return (
    <section className={`relative overflow-hidden rounded-3xl border border-inverse-line bg-inverse px-6 py-8 text-white sm:px-10 sm:py-10 ${banner ? "pt-28 sm:pt-44" : ""}`}>
      {banner && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={banner} alt="" aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full max-h-[28rem] w-full object-cover" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-t from-inverse from-35% via-inverse/75 to-inverse/10" />
        </>
      )}
      <div aria-hidden className="season-glow pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent-strong/20 blur-3xl" />
      <span aria-hidden className="season-corner pointer-events-none" />
      <span aria-hidden className="season-hang pointer-events-none" />
      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <Link href={back.href} className="text-sm font-medium text-zinc-300 hover:text-white">
            <span aria-hidden>← </span>
            {back.label}
          </Link>
          <h1 className="mt-3 break-words font-display text-4xl font-semibold sm:text-5xl">{name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {facts.map((f) => (
              <Badge key={f} tone="inverse">
                {f}
              </Badge>
            ))}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-start gap-2">{actions}</div>}
      </div>

      {progress && (
        <div className="relative mt-6 max-w-md">
          <div className="flex justify-between text-xs text-zinc-300">
            <span>{progress.label}</span>
            <span className="tabular-nums">{Math.round(progress.value * 100)}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Tournament progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.value * 100)}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15"
          >
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress.value * 100}%` }} />
          </div>
        </div>
      )}

      {champion && (
        <div className="season-shine relative mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 overflow-hidden rounded-2xl border border-accent/40 bg-linear-to-r from-accent/15 via-accent/10 to-transparent px-5 py-5 sm:px-6">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent/15 ring-1 ring-accent/40">
              <LaurelMark className="h-9 w-9 text-accent" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-accent-hover">Champion</p>
              <p className="font-display text-3xl font-semibold leading-tight">{champion}</p>
            </div>
          </div>
          {runnerUp && (
            <div className="border-white/15 sm:border-l sm:pl-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Runner-up</p>
              <p className="font-display text-xl font-semibold text-zinc-200">{runnerUp}</p>
            </div>
          )}
          {third && (
            <div className="border-white/15 sm:border-l sm:pl-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Third place</p>
              <p className="font-display text-lg font-semibold text-zinc-300">{third}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
