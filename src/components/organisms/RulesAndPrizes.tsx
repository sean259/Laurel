import { medalClass } from "@/lib/medals";
import { ordinal } from "@/lib/ordinal";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

const URL = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Plain text with web addresses turned into links. */
function Linkified({ text }: { text: string }) {
  return text.split(URL).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-medium text-accent-ink underline underline-offset-2">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/** What players are playing for and the rules they play by. Renders nothing when neither is set. */
export function RulesAndPrizes({ rules, prizes }: { rules: string | null; prizes: string[] }) {
  const won = prizes.map((prize, i) => ({ place: i + 1, prize })).filter((p) => p.prize);
  if (!rules && won.length === 0) return null;
  const both = !!rules && won.length > 0;
  return (
    <section id="rules" className="scroll-mt-24">
      <SectionHeading title={both ? "Prizes and rules" : rules ? "Rules" : "Prizes"} />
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
