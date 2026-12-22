import type { MvpRow } from "@/lib/mvp";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";
import { PlayerName } from "../molecules/PlayerName";

/** Players picked as match MVP, most first. Renders nothing until the first MVP is picked. */
export function MvpBoard({ rows, finals, profiles = false }: { rows: MvpRow[]; finals: string | null; profiles?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <SectionHeading title="MVPs" description={finals ? `Finals MVP: ${finals}` : "Player of the match picks so far."} />
      <Card padding="none" radius="2xl" className="overflow-hidden">
        <ol className="divide-y divide-line">
          {rows.slice(0, 10).map((r, i) => (
            <li key={r.name} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-6 text-right text-sm font-semibold tabular-nums text-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">
                <PlayerName name={r.name} link={profiles} className="font-medium text-ink" />
                {r.name === finals && <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400">Finals MVP</span>}
                {r.team && <span className="ml-2 text-sm text-muted">{r.team}</span>}
              </span>
              <span className="flex items-center gap-1 text-sm font-semibold tabular-nums text-ink">
                <span aria-hidden className="text-amber-500">★</span>
                {r.count}
                <span className="sr-only"> MVP{r.count === 1 ? "" : "s"}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
