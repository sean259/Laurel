/** MVP counts and the finals MVP, from finished matches' `mvp` (a player name). */
type M = { mvp: string | null; status: string; bracket: string; round: number; nextMatchId: string | null };

export type MvpRow = { name: string; team: string | null; count: number };

/** Players by number of MVPs, most first (ties by name). */
export function mvpTable(matches: M[], teams: { name: string; members: string[] }[]): MvpRow[] {
  const counts = new Map<string, number>();
  for (const m of matches) if (m.status === "COMPLETED" && m.mvp) counts.set(m.mvp, (counts.get(m.mvp) ?? 0) + 1);
  const teamOf = (p: string) => teams.find((t) => t.members.some((x) => x.toLowerCase() === p.toLowerCase()))?.name ?? null;
  return [...counts.entries()].map(([name, count]) => ({ name, team: teamOf(name), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The MVP of the deciding match (the final, or the last grand final), if one was picked. */
export function finalsMvp(matches: M[]): string | null {
  const grand = matches.filter((m) => m.bracket === "GRAND_FINAL" && m.status === "COMPLETED").sort((a, b) => b.round - a.round)[0];
  const final = grand ?? matches.find((m) => m.bracket === "WINNERS" && !m.nextMatchId && m.status === "COMPLETED");
  return final?.mvp ?? null;
}

/** One line for the results picture: "Finals MVP: Ana", else "Most MVPs: Ana (3)". */
export function mvpLine(matches: M[], teams: { name: string; members: string[] }[]): string | null {
  const f = finalsMvp(matches);
  if (f) return `Finals MVP: ${f}`;
  const top = mvpTable(matches, teams);
  if (top.length === 0 || (top[1] && top[1].count === top[0].count)) return null;
  return `Most MVPs: ${top[0].name} (${top[0].count})`;
}
