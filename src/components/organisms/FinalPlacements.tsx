import type { Placement } from "@/lib/placements";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

const MEDAL = ["bg-amber-400/20 text-amber-500 ring-amber-400/40", "bg-zinc-300/20 text-zinc-400 ring-zinc-300/40", "bg-orange-400/15 text-orange-500 ring-orange-400/40"];

/** Where everyone finished, best first. Entries knocked out in the same round share a place. */
export function FinalPlacements({ placements, names }: { placements: Placement[]; names: Record<string, string> }) {
  if (placements.length === 0) return null;
  return (
    <section>
      <SectionHeading title="Final placements" description="Teams knocked out in the same round share a place." />
      <Card padding="none" radius="2xl" className="overflow-hidden">
        <ol className="divide-y divide-line">
          {placements.map((p) => (
            <li key={p.label} className="flex items-start gap-4 px-4 py-3 sm:px-5">
              <span
                className={`grid h-9 min-w-16 shrink-0 place-items-center rounded-xl px-2 text-sm font-semibold tabular-nums ring-1 ${
                  p.from <= 3 ? MEDAL[p.from - 1] : "bg-surface-sunken text-muted ring-line"
                }`}
              >
                {p.label}
              </span>
              <ul className="flex min-h-9 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                {p.participantIds.map((id) => (
                  <li key={id} className={p.from === 1 ? "font-display text-lg font-semibold text-ink" : "font-medium text-ink"}>
                    {names[id]}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
