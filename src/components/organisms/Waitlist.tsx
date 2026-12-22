"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

type Entry = { id: string; name: string; members: string[] };

/** People (or squads) waiting for a spot, in the order they'll move in. */
export function Waitlist({ tournamentId, entries, squads, canManage }: { tournamentId: string; entries: Entry[]; squads: boolean; canManage: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  if (entries.length === 0) return null;

  async function remove(e: Entry) {
    if (!window.confirm(`Take ${e.name} off the waitlist?`)) return;
    setBusy(e.id);
    const res = await fetch(`/api/tournaments/${tournamentId}/waitlist`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: e.id }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) window.alert("Couldn't remove them. Check your connection and try again.");
    router.refresh();
  }

  return (
    <section>
      <SectionHeading
        title="Waitlist"
        count={entries.length}
        description={`All spots are taken. If one opens before the start, the next ${squads ? "team" : "person"} in line moves in automatically.${canManage ? " Raise the spot limit or remove someone to make room." : ""}`}
      />
      <Card padding="none" radius="2xl" className="overflow-hidden">
        <ol className="divide-y divide-line">
          {entries.map((e, i) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-7 shrink-0 text-right text-sm font-semibold tabular-nums text-subtle">#{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                {e.name}
                {squads && (
                  <span className="ml-1.5 font-normal text-muted">
                    · {e.members.length} {e.members.length === 1 ? "player" : "players"}
                  </span>
                )}
              </span>
              {canManage && (
                <button type="button" onClick={() => remove(e)} disabled={busy !== null} className="rounded text-xs font-medium text-muted hover:text-danger" aria-label={`Remove ${e.name} from the waitlist`}>
                  {busy === e.id ? "Removing…" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
