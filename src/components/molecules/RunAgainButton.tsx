"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buttonStyles } from "../atoms/Button";

/**
 * "Run it again": copies this tournament's settings, rules and prizes into a new draft, with or
 * without the same teams, then opens the copy's edit page.
 */
export function RunAgainButton({ id, hasEntries }: { id: string; hasEntries: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"settings" | "teams" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function copy(teams: boolean) {
    setBusy(teams ? "teams" : "settings");
    setError(null);
    const res = await fetch(`/api/tournaments/${id}/duplicate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teams }),
    }).catch(() => null);
    if (!res?.ok) {
      setError((res && (await res.json().catch(() => ({}))).error) || "Couldn't make the copy. Check your connection and try again.");
      setBusy(null);
      return;
    }
    const { id: copyId } = await res.json();
    router.push(`/tournaments/${copyId}/edit`);
  }

  const option = "block w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-sunken disabled:opacity-50";

  return (
    <div ref={box} className="relative">
      <button type="button" className={buttonStyles({ variant: "inverse" })} onClick={() => (hasEntries ? setOpen(!open) : copy(false))} aria-expanded={hasEntries ? open : undefined} disabled={busy !== null}>
        {busy && !open ? "Copying…" : "Run it again"}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-line bg-surface p-1.5 shadow-xl shadow-elevate">
          <p className="px-3 pt-2 pb-1 text-xs text-muted">Make a new draft with the same settings, rules and prizes.</p>
          <button role="menuitem" type="button" className={option} onClick={() => copy(false)} disabled={busy !== null}>
            <span className="block text-sm font-medium text-ink">{busy === "settings" ? "Copying…" : "Fresh sign-ups"}</span>
            <span className="block text-xs text-muted">Start with no one signed up.</span>
          </button>
          <button role="menuitem" type="button" className={option} onClick={() => copy(true)} disabled={busy !== null}>
            <span className="block text-sm font-medium text-ink">{busy === "teams" ? "Copying…" : "Same players and teams"}</span>
            <span className="block text-xs text-muted">Copy everyone who played. Results aren’t copied.</span>
          </button>
          {error && <p className="px-3 py-2 text-xs text-danger">{error}</p>}
        </div>
      )}
      {error && !open && <p className="absolute right-0 mt-2 w-64 rounded-lg bg-surface p-2 text-xs text-danger shadow">{error}</p>}
    </div>
  );
}
