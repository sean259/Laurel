import type { Placement } from "@/lib/placements";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

import { medalClass } from "@/lib/medals";

/** Where everyone finished, best first. Entries knocked out in the same round share a place. */
export function FinalPlacements({
  placements,
  names,
  prizes = [],
  action,
}: {
  placements: Placement[];
  names: Record<string, string>;
  /** Prizes by place (index 0 = 1st). A shared place shows the prize for its first spot. */
  prizes?: string[];
  /** e.g. a "Share results" link beside the heading. */
  action?: React.ReactNode;
}) {
  if (placements.length === 0) return null;
  return (
    <section>
      <SectionHeading title="Final placements" description={placements.some((p) => p.from !== p.to) ? "Entries knocked out in the same round share a place." : undefined} actions={action} />
      <Card padding="none" radius="2xl" className="overflow-hidden">
        <ol className="divide-y divide-line">
          {placements.map((p) => (
            <li key={p.label} className="flex items-start gap-4 px-4 py-3 sm:px-5">
              <span
                className={`grid h-9 min-w-16 shrink-0 place-items-center rounded-xl px-2 text-sm font-semibold tabular-nums ring-1 ${
                  medalClass(p.from)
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
              {prizes[p.from - 1] && (
                <span className="mt-1.5 shrink-0 rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-medium text-accent-tint-ink">{prizes[p.from - 1]}</span>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
