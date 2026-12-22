import type { CSSProperties, ReactNode } from "react";
import { LaurelMark } from "../atoms/LaurelMark";

/**
 * Decorative live tournament shown in the home hero: an 8-player bracket with real connector
 * lines (the same .bk styles as the app), a final waiting to be played and a player's reported
 * result. Hidden from screen readers; phones skip it.
 */
export function SampleBracket() {
  const Slot = ({ name, score, win }: { name: string; score?: number; win?: boolean }) => (
    <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-[13px] ${win ? "font-semibold text-white" : "text-zinc-400"}`}>
      <span className="truncate">{name}</span>
      <span className="tabular-nums">{score ?? ""}</span>
    </div>
  );
  const Match = ({ children, ready }: { children: ReactNode; ready?: boolean }) => (
    <div
      className={`w-full divide-y overflow-hidden rounded-lg border ${
        ready ? "season-ready divide-accent/25 border-accent/60 bg-accent/10 ring-4 ring-accent/15" : "divide-white/10 border-white/10 bg-white/[0.04]"
      }`}
    >
      {children}
    </div>
  );
  const Column = ({ label, children, cls }: { label: string; children: ReactNode; cls: string }) => (
    <div className="flex w-32 shrink-0 flex-col">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{label}</p>
      <div className={`bk-cells ${cls}`}>{children}</div>
    </div>
  );
  const Cell = ({ children }: { children: ReactNode }) => <div className="bk-cell">{children}</div>;

  return (
    <div aria-hidden className="relative hidden sm:block">
      <div className="hero-float rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/40 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-lg font-semibold text-white">Winter Cup</p>
            <p className="text-xs text-zinc-400">Single elimination · Best of 3</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent-hover">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Live
          </span>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-[86%] rounded-full bg-accent" />
        </div>

        <div className="bk mt-5" style={{ "--bk-gap": "1.5rem", "--bk-line": "rgb(255 255 255 / 0.16)" } as CSSProperties}>
          <Column label="Quarters" cls="bk-has-next">
            <Cell>
              <Match>
                <Slot name="Aurora" score={2} win />
                <Slot name="Vortex" score={0} />
              </Match>
            </Cell>
            <Cell>
              <Match>
                <Slot name="Nimbus" score={1} />
                <Slot name="Kestrel" score={2} win />
              </Match>
            </Cell>
            <Cell>
              <Match>
                <Slot name="Ember" score={2} win />
                <Slot name="Tidal" score={1} />
              </Match>
            </Cell>
            <Cell>
              <Match>
                <Slot name="Quartz" score={0} />
                <Slot name="Halo" score={2} win />
              </Match>
            </Cell>
          </Column>
          <Column label="Semis" cls="bk-has-next bk-has-prev">
            <Cell>
              <Match>
                <Slot name="Aurora" score={2} win />
                <Slot name="Kestrel" score={1} />
              </Match>
            </Cell>
            <Cell>
              <Match>
                <Slot name="Ember" score={2} win />
                <Slot name="Halo" score={0} />
              </Match>
            </Cell>
          </Column>
          <Column label="Final" cls="bk-has-prev">
            <Cell>
              <div className="w-full">
                <Match ready>
                  <Slot name="Aurora" />
                  <Slot name="Ember" />
                </Match>
                <LaurelMark className="mx-auto mt-3 h-7 w-7 text-accent" />
              </div>
            </Cell>
          </Column>
        </div>
      </div>

      {/* A player's reported result, waiting for the organizer. */}
      <div className="hero-float-late absolute -bottom-6 -right-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/95 px-4 py-3 shadow-xl shadow-black/40">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent/15 text-accent-hover">
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
            <path d="M6.4 11.2 3.2 8l-1.1 1.1 4.3 4.3 8-8-1.1-1.1z" />
          </svg>
        </span>
        <div>
          <p className="text-xs font-semibold text-white">Ember reported 2–1</p>
          <p className="text-[11px] text-zinc-400">Waiting for you to confirm</p>
        </div>
      </div>
    </div>
  );
}
