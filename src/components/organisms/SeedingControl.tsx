"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";

type Entry = { id: string; name: string; detail?: string };

/**
 * Organizers, before the start: a "Change seeding" button over the entry list that opens an editor
 * to reorder seeds (drag the handle, use the arrows, or shuffle). Seed 1 is the top seed.
 */
export function SeedingControl({ tournamentId, entries, children }: { tournamentId: string; entries: Entry[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (entries.length < 2) return <>{children}</>;
  return open ? (
    <SeedingEditor tournamentId={tournamentId} entries={entries} onClose={() => setOpen(false)} />
  ) : (
    <div>
      <div className="mb-3 flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
            <path d="M6 3v14m0 0-3-3m3 3 3-3M14 17V3m0 0-3 3m3-3 3 3" />
          </svg>
          Change seeding
        </Button>
      </div>
      {children}
    </div>
  );
}

function SeedingEditor({ tournamentId, entries, onClose }: { tournamentId: string; entries: Entry[]; onClose: () => void }) {
  const router = useRouter();
  const [order, setOrder] = useState(entries);
  const [dragging, setDragging] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const changed = order.some((e, i) => e.id !== entries[i].id);

  const move = (from: number, to: number) =>
    setOrder((list) => {
      if (to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  // Pointer drag (mouse and touch): the row under the pointer's height is where the dragged one goes.
  function onPointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    const from = order.findIndex((x) => x.id === dragging);
    let to = from;
    order.forEach((x, i) => {
      const r = rows.current.get(x.id)?.getBoundingClientRect();
      if (r && e.clientY > r.top && e.clientY < r.bottom) to = i;
    });
    if (to !== from) move(from, to);
  }

  function shuffle() {
    const list = [...order];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    setOrder(list);
  }

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/seeds`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: order.map((e) => e.id) }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError((res && (await res.json().catch(() => ({}))).error) || "Couldn't save. Check your connection and try again.");
      return;
    }
    onClose();
    router.refresh();
  }

  const arrow = "grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-surface-sunken hover:text-ink disabled:opacity-30";

  return (
    <Card padding="md" radius="2xl" className="space-y-4 ring-2 ring-accent/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">Change seeding</h3>
          <p className="text-sm text-muted">Seed 1 is the top seed. Drag the handle, use the arrows, or shuffle for a random draw.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={shuffle} disabled={busy}>
            Shuffle
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOrder(entries)} disabled={busy || !changed}>
            Reset
          </Button>
        </div>
      </div>
      <ol className="space-y-1.5" onPointerMove={onPointerMove} onPointerUp={() => setDragging(null)} onPointerCancel={() => setDragging(null)}>
        {order.map((e, i) => (
          <li
            key={e.id}
            ref={(el) => {
              if (el) rows.current.set(e.id, el);
              else rows.current.delete(e.id);
            }}
            className={`flex items-center gap-2 rounded-xl border bg-surface px-2 py-1.5 transition-shadow ${
              dragging === e.id ? "border-accent shadow-lg shadow-elevate" : "border-line"
            }`}
          >
            <button
              type="button"
              aria-label={`Move ${e.name} (seed ${i + 1}). Use the arrow keys.`}
              className="grid h-8 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-subtle hover:bg-surface-sunken hover:text-ink active:cursor-grabbing"
              onPointerDown={(ev) => {
                ev.preventDefault();
                // Keep getting moves while the finger or mouse leaves the handle.
                try {
                  (ev.currentTarget.closest("ol") as HTMLElement | null)?.setPointerCapture(ev.pointerId);
                } catch {}
                setDragging(e.id);
              }}
              onKeyDown={(ev) => {
                if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
                  ev.preventDefault();
                  move(i, ev.key === "ArrowUp" ? i - 1 : i + 1);
                  requestAnimationFrame(() => (rows.current.get(e.id)?.querySelector("button") as HTMLButtonElement | null)?.focus());
                }
              }}
            >
              <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <circle cx="7" cy="5" r="1.4" /><circle cx="13" cy="5" r="1.4" /><circle cx="7" cy="10" r="1.4" /><circle cx="13" cy="10" r="1.4" /><circle cx="7" cy="15" r="1.4" /><circle cx="13" cy="15" r="1.4" />
              </svg>
            </button>
            <span className="w-7 shrink-0 text-right text-sm font-semibold tabular-nums text-accent-ink">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
              {e.name}
              {e.detail && <span className="ml-1.5 font-normal text-muted">· {e.detail}</span>}
            </span>
            <button type="button" className={arrow} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${e.name} up`}>
              ↑
            </button>
            <button type="button" className={arrow} onClick={() => move(i, i + 1)} disabled={i === order.length - 1} aria-label={`Move ${e.name} down`}>
              ↓
            </button>
          </li>
        ))}
      </ol>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="accent" onClick={save} disabled={busy || !changed}>
          {busy ? "Saving…" : "Save seeding"}
        </Button>
      </div>
    </Card>
  );
}
