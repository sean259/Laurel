import { medalClass } from "@/lib/medals";
import { ordinal } from "@/lib/ordinal";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";
import { Linkified } from "../molecules/Linkified";

/** What players are playing for and the rules they play by. Renders nothing when neither is set. */
export function RulesAndPrizes({ rules, prizes, entryFee = null }: { rules: string | null; prizes: string[]; entryFee?: string | null }) {
  const won = prizes.map((prize, i) => ({ place: i + 1, prize })).filter((p) => p.prize);
  if (!rules && won.length === 0 && !entryFee) return null;
  const both = !!rules && won.length > 0;
  return (
    <section id="rules" className="scroll-mt-24">
      <SectionHeading title={both ? "Prizes and rules" : rules ? "Rules" : won.length ? "Prizes" : "Entry fee"} />
      {entryFee && (
        <p className="mb-4 inline-flex items-center gap-2 rounded-xl bg-surface-sunken px-3.5 py-2 text-sm text-ink">
          <span className="font-semibold">Entry fee</span>
          <span className="text-muted">{entryFee}</span>
        </p>
      )}
      <div className={both ? "grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""}>
        {won.length > 0 && (
          <Card padding="none" radius="2xl" className="overflow-hidden">
            <ol className="divide-y divide-line">
              {won.map(({ place, prize }) => (
                <li key={place} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                  <span className={`grid h-9 w-12 shrink-0 place-items-center rounded-xl text-sm font-semibold tabular-nums ring-1 ${medalClass(place)}`}>{ordinal(place)}</span>
                  <span className={place === 1 ? "font-display text-lg font-semibold text-ink" : "font-medium text-ink"}>{prize}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}
        {rules && (
          <Card padding="lg" radius="2xl">
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink">
              <Linkified text={rules} />
            </p>
          </Card>
        )}
      </div>
    </section>
  );
}
