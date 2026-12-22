"use client";

import { useState } from "react";
import { Card } from "../atoms/Card";
import { SectionHeading } from "../molecules/SectionHeading";

/**
 * Organizers only: tick who has paid the entry fee. Saves each tick right away; nothing here is
 * shown to players.
 */
export function EntryFees({ tournamentId, fee, entries, unit }: { tournamentId: string; fee: string; entries: { name: string; paid: boolean }[]; unit: "team" | "player" }) {
  const [paid, setPaid] = useState(() => new Map(entries.map((e) => [e.name, e.paid])));
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const count = entries.filter((e) => paid.get(e.name)).length;

  async function toggle(name: string) {
    const next = !paid.get(name);
    setPaid((m) => new Map(m).set(name, next));
    setSaving(name);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/paid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, paid: next }),
    }).catch(() => null);
    setSaving(null);
    if (!res?.ok) {
      setPaid((m) => new Map(m).set(name, !next));
      setError(`Couldn't save ${name}. Check your connection and try again.`);
    }
  }

  return (
    <section>
      <SectionHeading
        title="Entry fees"
        description={
          <>
            <span className="font-medium text-ink">{fee}</span> · Only organizers see this list. Tap a {unit} to mark them paid.
          </>
        }
        actions={
          entries.length > 0 && (
            <span className={`rounded-full px-3 py-1 text-sm font-semibold tabular-nums ${count === entries.length ? "bg-success-soft text-success" : "bg-surface-sunken text-ink"}`}>
              {count} of {entries.length} paid
            </span>
          )
        }
      />
      {entries.length === 0 ? (
        <p className="text-sm text-muted">No one has signed up yet.</p>
      ) : (
        <Card padding="sm" radius="2xl">
          <ul className="flex flex-wrap gap-2">
            {entries.map(({ name }) => {
              const on = !!paid.get(name);
              return (
                <li key={name}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(name)}
                    disabled={saving === name}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                      on ? "border-success-line bg-success-soft text-success" : "border-line bg-surface text-ink hover:border-line-strong"
                    }`}
                  >
                    <span aria-hidden className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${on ? "bg-success text-white" : "ring-1 ring-line-strong"}`}>
                      {on && "✓"}
                    </span>
                    {name}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
