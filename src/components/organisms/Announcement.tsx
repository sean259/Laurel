"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ANNOUNCEMENT_MAX } from "@/lib/validation";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Textarea } from "../atoms/Input";
import { Linkified } from "../molecules/Linkified";
import { LocalTime } from "../molecules/LocalTime";

const Megaphone = () => (
  <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <path d="M3 8.5v3a1 1 0 0 0 1 1h2l5 3.5v-12L6 7.5H4a1 1 0 0 0-1 1ZM14 7a3.5 3.5 0 0 1 0 6M6.5 12.5l1 4h2" />
  </svg>
);

/**
 * The organizers' pinned message at the top of the tournament page ("Semis start at 7 PM, Court 2").
 * Everyone sees it; organizers can post, edit and remove it. Open pages pick changes up live.
 */
export function Announcement({ tournamentId, text, at, canManage }: { tournamentId: string; text: string | null; at: string | null; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(method: "POST" | "DELETE") {
    if (method === "DELETE" && !window.confirm("Take the announcement down?")) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/announcement`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(method === "POST" && { body: JSON.stringify({ text: draft }) }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError((res && (await res.json().catch(() => ({}))).error) || "Couldn't save. Check your connection and try again.");
      return;
    }
    setEditing(false);
    if (method === "DELETE") setDraft("");
    router.refresh();
  }

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send("POST");
        }}
        className="space-y-3 rounded-3xl border border-accent/40 bg-accent-soft p-5"
      >
        <label htmlFor="announcement" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Megaphone /> Announcement for everyone
        </label>
        <Textarea
          id="announcement"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          maxLength={ANNOUNCEMENT_MAX}
          autoFocus
          placeholder="e.g. Semifinals start at 7 PM on Court 2. Captains, check in at the desk."
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-subtle">
            {draft.length}/{ANNOUNCEMENT_MAX}
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => (setEditing(false), setDraft(text ?? ""), setError(null))}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={busy || !draft.trim()}>
              {busy ? "Posting…" : text ? "Update" : "Post"}
            </Button>
          </div>
        </div>
        {error && <Alert>{error}</Alert>}
      </form>
    );
  }

  if (!text) {
    return canManage ? (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-3 text-sm font-medium text-muted transition hover:border-accent hover:text-ink"
      >
        <Megaphone /> Post an announcement for players
      </button>
    ) : null;
  }

  return (
    <section aria-label="Announcement" className="flex gap-4 rounded-3xl border border-accent/40 bg-accent-soft p-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
        <Megaphone />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent-ink">
          Announcement{at && <span className="font-normal normal-case tracking-normal text-muted"> · <LocalTime iso={at} /></span>}
        </p>
        <p className="mt-1 whitespace-pre-line break-words text-ink">
          <Linkified text={text} />
        </p>
        {canManage && (
          <div className="mt-2 flex gap-4 text-xs font-medium">
            <button type="button" onClick={() => setEditing(true)} className="text-muted hover:text-ink">
              Edit
            </button>
            <button type="button" onClick={() => send("DELETE")} disabled={busy} className="text-muted hover:text-danger">
              {busy ? "Removing…" : "Remove"}
            </button>
          </div>
        )}
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    </section>
  );
}
