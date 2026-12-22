"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Small trash button for a tournament card (owner's dashboard). Asks first, then deletes. */
export function DeleteTournamentButton({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm(`Delete "${name}" permanently? Its bracket, scores and sign-ups go too. This can't be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/tournaments/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      const error = res ? (await res.json().catch(() => ({}))).error : null;
      window.alert(error ?? "Couldn't delete it. Check your connection and try again.");
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={busy}
      title={`Delete ${name}`}
      aria-label={`Delete ${name}`}
      className={`grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-subtle transition hover:border-danger hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50 ${className}`}
    >
      {busy ? (
        <span aria-hidden className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
          <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M5 5.5l.8 10.6a1 1 0 0 0 1 .9h6.4a1 1 0 0 0 1-.9L15 5.5M8.5 9v5M11.5 9v5" />
        </svg>
      )}
    </button>
  );
}
