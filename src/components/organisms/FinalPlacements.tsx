import type { Placement } from "@/lib/placements";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

import { medalClass } from "@/lib/medals";

// Podium heights (1st tallest, in the middle on wider screens) and their coloured top bars.
const STEP = ["sm:order-2 sm:pt-12", "sm:order-1 sm:pt-8", "sm:order-3 sm:pt-6"];
const BAR = ["bg-amber-400", "bg-zinc-400", "bg-orange-400"];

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
  const podium = placements.filter((p) => p.from <= 3);
  const rest = placements.filter((p) => p.from > 3);
  const prize = (p: Placement) => prizes[p.from - 1];
  return (
    <section>
      <SectionHeading
        title="Final placements"
        description={placements.some((p) => p.from !== p.to) ? "Entries knocked out in the same round share a place." : undefined}
        actions={action}
      />

      {/* The podium: 1st in the middle and tallest on wider screens; 1st, 2nd, 3rd down a phone. */}
      <ol className={`grid items-end gap-3 ${podium.length > 1 ? "sm:grid-cols-3" : ""}`}>
        {podium.map((p) => (
          <li key={p.label} className={`relative flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-surface px-4 py-4 sm:block sm:px-5 sm:pb-5 sm:text-center ${STEP[p.from - 1]}`}>
            <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${BAR[p.from - 1]}`} />
            <span className={`inline-grid h-9 min-w-16 shrink-0 place-items-center rounded-xl px-2 text-sm font-semibold tabular-nums ring-1 ${medalClass(p.from)}`}>
              {p.label}
            </span>
            <ul className="min-w-0 flex-1 space-y-0.5 sm:mt-3">
              {p.participantIds.map((id) => (
                <li key={id} className={`break-words font-display font-semibold text-ink ${p.from === 1 ? "text-2xl sm:text-3xl" : "text-xl"}`}>
                  {names[id]}
                </li>
              ))}
            </ul>
            {prize(p) && <p className="shrink-0 sm:mt-3 sm:inline-block rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-medium text-accent-tint-ink">{prize(p)}</p>}
          </li>
        ))}
      </ol>

      {rest.length > 0 && (
        <Card padding="none" radius="2xl" className="mt-3 overflow-hidden">
          <ol className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
            {rest.map((p, i) => (
              <li key={p.label} className={`flex items-start gap-3 px-4 py-3 sm:px-5 ${i >= 2 ? "sm:border-t sm:border-line" : ""}`}>
                <span
                  className={`grid h-8 min-w-14 shrink-0 place-items-center rounded-lg px-2 text-xs font-semibold tabular-nums ring-1 ${medalClass(p.from)}`}
                >
                  {p.label}
                </span>
                <ul className="flex min-h-8 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                  {p.participantIds.map((id) => (
                    <li key={id} className="font-medium text-ink">
                      {names[id]}
                    </li>
                  ))}
                </ul>
                {prize(p) && (
                  <span className="mt-1 shrink-0 rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-medium text-accent-tint-ink">{prize(p)}</span>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </section>
  );
}
