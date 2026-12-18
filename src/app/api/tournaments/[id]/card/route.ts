import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { formatLabel } from "@/lib/formats";
import { signupState } from "@/lib/signups";
import { findChampion } from "@/lib/standings";
import type { TournamentCard } from "@/lib/card";

// Public summary for the link-preview image worker (og-worker/). Private tournaments 404.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getDb().tournament.findUnique({
    where: { id },
    include: {
      participants: { orderBy: { seed: "asc" }, select: { id: true, name: true } },
      players: { orderBy: { createdAt: "asc" }, select: { name: true } },
      matches: true,
    },
  });
  if (!t || t.visibility === "PRIVATE") return NextResponse.json({ error: "Not found" }, { status: 404 });

  const teams = t.teamSize > 1;
  const count = teams ? t.players.length : t.participants.length;
  const names = Object.fromEntries(t.participants.map((p) => [p.id, p.name]));
  const played = t.matches.filter((m) => m.status === "COMPLETED" && !m.bye);
  const championId = t.status === "COMPLETED" ? findChampion(t.format, t.participants.map((p) => p.id), t.matches) : null;
  const roster = (teams ? t.players : t.participants).map((p) => p.name);

  const card: TournamentCard = {
    name: t.name,
    status: t.status,
    facts: [formatLabel(t.format), t.game ?? "Any game", teams ? `${t.teamSize}v${t.teamSize}` : "Solo", `${count} player${count === 1 ? "" : "s"}`],
    signupsOpen: signupState(t, count) === "open",
    count,
    maxEntries: t.maxEntries,
    played: played.length,
    total: t.matches.filter((m) => !m.bye).length,
    champion: championId ? (names[championId] ?? null) : null,
    latest: [...played]
      .sort((a, b) => b.round - a.round || a.position - b.position)
      .slice(0, 2)
      .map((m) => ({
        p1: names[m.participant1Id ?? ""] ?? "TBD",
        s1: m.score1,
        p2: names[m.participant2Id ?? ""] ?? "TBD",
        s2: m.score2,
        winner: m.winnerId === m.participant1Id ? 1 : 2,
      })),
    roster: roster.slice(0, 8),
    rosterCount: roster.length,
  };
  return NextResponse.json(card, { headers: { "Cache-Control": "no-store" } });
}
