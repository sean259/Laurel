import { mvpLine } from "@/lib/mvp";
import type { Metadata } from "next";
import Link from "next/link";
import { siteOrigin } from "@/lib/origin";
import { notFound } from "next/navigation";
import { ShareResults, type ResultRow } from "@/components/organisms/ShareResults";
import { canView, currentAccount, roleIn } from "@/lib/access";
import { getDb } from "@/lib/db";
import { formatLabel } from "@/lib/formats";
import { computePlacements } from "@/lib/placements";
import { accentStyle, findAccent } from "@/lib/accents";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getDb().tournament.findUnique({ where: { id }, select: { id: true, name: true, visibility: true, ownerId: true } });
  if (!t || !canView(t, t.visibility === "PRIVATE" ? await roleIn(t, await currentAccount()) : null)) return { title: "Tournament not found" };
  return { title: `Results · ${t.name}`, robots: t.visibility === "PUBLIC" ? undefined : { index: false, follow: false } };
}

/** Final results with a shareable picture (drawn in the browser) for posting on social media. */
export default async function ResultsPage({ params }: Props) {
  const { id } = await params;
  const db = getDb();
  const t = await db.tournament.findUnique({
    where: { id },
    include: {
      participants: { orderBy: { seed: "asc" }, select: { id: true, name: true, members: true } },
      matches: { orderBy: [{ round: "asc" }, { position: "asc" }] },
    },
  });
  if (!t || !canView(t, t.visibility === "PRIVATE" ? await roleIn(t, await currentAccount()) : null)) notFound();

  const back = (
    <Link href={`/tournaments/${t.id}`} className="text-sm font-medium text-muted hover:text-ink">
      ← {t.name}
    </Link>
  );
  if (t.status !== "COMPLETED") {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        {back}
        <h1 className="font-display text-3xl font-semibold text-ink">Not finished yet</h1>
        <p className="text-muted">The results can be shared once every match has been played.</p>
      </div>
    );
  }

  const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
  const rows: ResultRow[] = computePlacements(
    t.format,
    t.participants.map((p) => p.id),
    t.matches,
  ).map((p) => ({ label: p.label, place: p.from, names: p.participantIds.map((pid) => names[pid] ?? "?"), prize: t.prizes[p.from - 1] || null }));

  const origin = await siteOrigin();

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-accent={findAccent(t.accent) ? "" : undefined} style={accentStyle(t.accent)}>
      {back}
      <ShareResults
        name={t.name}
        details={[t.game, formatLabel(t.format)].filter(Boolean).join(" · ")}
        finishedAt={t.updatedAt.toISOString()}
        rows={rows}
        url={`${origin}/tournaments/${t.id}`}
        shareable={t.visibility !== "PRIVATE"}
        hue={findAccent(t.accent)?.h}
        mvp={t.teamSize > 1 ? mvpLine(t.matches, t.participants) : null}
      />
    </div>
  );
}
