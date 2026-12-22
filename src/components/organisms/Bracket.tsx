"use client";

import type { Match, TournamentFormat } from "@prisma/client";
import { useEffect, useRef, useState } from "react";
import { groupName } from "@/lib/groups";
import { matchBestOf } from "@/lib/series";
import { Card } from "../atoms/Card";
import { LaurelMark } from "../atoms/LaurelMark";
import { SectionHeading } from "../molecules/SectionHeading";
import { MatchCard } from "./MatchCard";

type Series = { bestOf: number; finalsBestOf: number | null };

type Props = {
  matches: Match[];
  names: Record<string, string>;
  format: TournamentFormat;
  /** Match length settings (best of N). */
  series?: Series;
  /** Show score entry and correction controls (organizer only). */
  canManage?: boolean;
  /** Team games: each team's players (for the match MVP). */
  rosters?: Record<string, string[]>;
};

type Label = (index: number, total: number) => string;
/** Something shown under the last round (the third-place match). */
type Extra = { id: string; title: string; node: React.ReactNode };

// A round's column: the full width on phones (one round at a time); on wider screens columns grow
// to fill the box, between 14rem and 20rem each (more rounds than fit scroll sideways).
const COLUMN = "w-full shrink-0 flex-col sm:flex sm:w-auto sm:min-w-56 sm:max-w-80 sm:flex-1";

// Round names that get the accent treatment.
const FINALS = ["Final", "Grand final", "Bracket reset"];

export function Bracket({ matches, names, format, series = { bestOf: 1, finalsBestOf: null }, canManage = false, rosters }: Props) {
  const bestOfOf = (m: Match) => matchBestOf({ format, ...series }, m, matches);
  const rounds = (ms: Match[], label: Label, connected = false, extra?: Extra) => (
    <Rounds canManage={canManage} matches={ms} names={names} label={label} connected={connected} bestOfOf={bestOfOf} rosters={rosters} extra={extra} />
  );

  if (format === "DOUBLE_ELIMINATION") {
    const winners = matches.filter((m) => m.bracket === "WINNERS");
    // Byes inside the losers bracket resolve automatically; hiding them keeps it readable.
    const losers = matches.filter((m) => m.bracket === "LOSERS" && !m.bye);
    const finals = matches.filter((m) => m.bracket === "GRAND_FINAL");
    return (
      <div className="space-y-10">
        <Section title="Winners bracket">{rounds(winners, (i, n) => (i === n ? "Winners final" : `Round ${i}`), true)}</Section>
        {losers.length > 0 && <Section title="Losers bracket">{rounds(losers, (i, n) => (i === n ? "Losers final" : `Round ${i}`))}</Section>}
        <Section title="Grand final">{rounds(finals, (i) => (i === 1 ? "Grand final" : "Bracket reset"))}</Section>
      </div>
    );
  }

  const knockoutLabel: Label = (i, n) => (i === n ? "Final" : i === n - 1 ? "Semifinals" : i === n - 2 ? "Quarterfinals" : `Round ${i}`);
  // The third-place match sits under the final, inside the same bracket.
  const third = matches.find((m) => m.bracket === "THIRD_PLACE");
  const thirdExtra: Extra | undefined = third && {
    id: third.id,
    title: `Third place${bestOfOf(third) > 1 ? ` · Bo${bestOfOf(third)}` : ""}`,
    node: <MatchCard match={third} names={names} canManage={canManage} bestOf={bestOfOf(third)} rosters={rosters} />,
  };

  if (format === "SINGLE_ELIMINATION") {
    return (
      <div className="space-y-10">
        <Section title="Bracket">
          {rounds(
            matches.filter((m) => m.bracket === "WINNERS"),
            knockoutLabel,
            true,
            thirdExtra,
          )}
        </Section>
      </div>
    );
  }

  if (format === "GROUPS") {
    const playoffs = matches.filter((m) => m.bracket === "WINNERS");
    const groupIds = [...new Set(matches.filter((m) => m.bracket === "GROUP").map((m) => m.group ?? 0))].sort((a, b) => a - b);
    const groupSections = groupIds.map((g) => (
      <Section key={g} title={`${groupName(g)} matches`}>
        {rounds(
          matches.filter((m) => m.bracket === "GROUP" && m.group === g),
          (i) => `Round ${i}`,
        )}
      </Section>
    ));
    return (
      <div className="space-y-10">
        {playoffs.length > 0 ? (
          <>
            <Section title="Playoffs">{rounds(playoffs, knockoutLabel, true, thirdExtra)}</Section>
          </>
        ) : (
          <section>
            <SectionHeading title="Playoffs" />
            <Card tone="outlined" className="text-center text-sm text-muted">
              The playoff bracket is drawn automatically when the last group match is played.
            </Card>
          </section>
        )}
        {groupSections}
      </div>
    );
  }

  return <Section title="Matches">{rounds(matches, (i) => `Round ${i}`)}</Section>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <SectionHeading title={title} />
      {/* Wide brackets scroll sideways; the region is focusable so keyboard users can scroll it too. */}
      <Card padding="none" className="season-frame overflow-x-auto p-4 sm:p-6" tabIndex={0} role="region" aria-label={title}>
        {children}
      </Card>
    </section>
  );
}

/**
 * Matches in columns by round. `label(index, total)` uses the 1-based column index.
 * `connected` draws bracket lines; it needs every position present in each round
 * (true for single elimination and the double-elimination winners bracket).
 * On phones only one round shows at a time: pick it with the tabs or swipe sideways.
 */
function Rounds({
  matches,
  names,
  label,
  connected = false,
  canManage,
  bestOfOf,
  rosters,
  extra,
}: {
  extra?: Extra;
  rosters?: Record<string, string[]>;
  matches: Match[];
  names: Record<string, string>;
  label: Label;
  connected?: boolean;
  canManage: boolean;
  bestOfOf: (m: Match) => number;
}) {
  const byRound = new Map<number, Match[]>();
  for (const m of [...matches].sort((a, b) => a.round - b.round || a.position - b.position)) {
    byRound.set(m.round, [...(byRound.get(m.round) ?? []), m]);
  }
  const columns = [...byRound.values()];
  // Start on the round being played: the first with a match waiting for a result.
  const current = columns.findIndex((ms) => ms.some((m) => m.status === "READY"));
  const [selected, setSelected] = useState(current >= 0 ? current : Math.max(0, columns.length - 1));
  const shown = Math.min(selected, columns.length - 1);
  const touchX = useRef<number | null>(null);

  // A link to #match-<id> (e.g. "Go to your match") switches to that match's round.
  const columnsRef = useRef(columns);
  const extraId = extra?.id;
  useEffect(() => {
    columnsRef.current = columns;
  });
  useEffect(() => {
    const follow = () => {
      const id = window.location.hash.match(/^#match-(.+)$/)?.[1];
      // The extra (third-place match) shows with the last round.
      const i = !id ? -1 : id === extraId ? columnsRef.current.length - 1 : columnsRef.current.findIndex((ms) => ms.some((m) => m.id === id));
      if (i >= 0) setSelected(i);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [extraId]);

  const title = (i: number) => {
    const bo = bestOfOf(columns[i][0]);
    return `${label(i + 1, columns.length)}${bo > 1 ? ` · Bo${bo}` : ""}`;
  };

  return (
    <>
      {columns.length > 1 && (
        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:hidden" role="tablist" aria-label="Rounds">
          {columns.map((ms, i) => (
            <button
              key={ms[0].round}
              type="button"
              role="tab"
              aria-selected={i === shown}
              onClick={() => setSelected(i)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                i === shown ? "bg-ink text-on-ink" : "bg-surface-sunken text-muted hover:text-ink"
              }`}
            >
              {label(i + 1, columns.length)}
            </button>
          ))}
        </div>
      )}
      <div
        className="bk w-full sm:w-max sm:min-w-full sm:justify-center"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) < 60) return;
          setSelected(Math.max(0, Math.min(columns.length - 1, shown + (dx < 0 ? 1 : -1))));
        }}
      >
        {columns.map((ms, i) => {
          const classes = connected ? `${i < columns.length - 1 ? "bk-has-next" : ""} ${i > 0 ? "bk-has-prev" : ""}` : "";
          return (
            <div key={ms[0].round} className={`${i === shown ? "flex" : "hidden"} ${COLUMN}`}>
              <h3
                className={`mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest ${
                  FINALS.includes(label(i + 1, columns.length)) ? "text-accent-ink" : "text-subtle"
                }`}
              >
                {FINALS.includes(label(i + 1, columns.length)) && <LaurelMark className="h-3.5 w-3.5" />}
                {title(i)}
              </h3>
              <div className={`bk-cells ${classes} ${connected ? "" : "justify-start gap-3"}`}>
                {ms.map((m) => {
                  const card = <MatchCard key={m.id} match={m} names={names} canManage={canManage} bestOf={bestOfOf(m)} rosters={rosters} />;
                  return connected ? (
                    <div key={m.id} className="bk-cell">
                      {card}
                    </div>
                  ) : (
                    card
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {extra && (
        // Same columns as above, so the extra lines up under the last round.
        <div
          className={`bk mt-6 w-full border-t border-line pt-5 sm:w-max sm:min-w-full sm:justify-center ${shown === columns.length - 1 ? "" : "max-sm:hidden"}`}
        >
          {columns.map((ms, i) =>
            i < columns.length - 1 ? (
              <div key={ms[0].round} aria-hidden className={`hidden ${COLUMN}`} />
            ) : (
              <div key={ms[0].round} className={`flex ${COLUMN}`}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-subtle">{extra.title}</h3>
                {extra.node}
              </div>
            ),
          )}
        </div>
      )}
      {columns.length > 1 && <p className="mt-3 text-center text-xs text-subtle sm:hidden">Swipe or tap a round to see the others.</p>}
    </>
  );
}
