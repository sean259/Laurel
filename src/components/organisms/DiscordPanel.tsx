"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Input } from "../atoms/Input";

/**
 * Owner: connect a Discord channel. Laurel posts sign-ups opening, the start, announcements,
 * match results (optional) and the final placements there. The webhook link stays on the server;
 * this only knows whether one is set.
 */
export function DiscordPanel({ tournamentId, connected, results, games, series }: { tournamentId: string; connected: boolean; results: boolean; games: boolean; /** Has best-of series (so games can be posted). */ series: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [editing, setEditing] = useState(!connected);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function call(method: "PUT" | "POST" | "DELETE", body?: object, done?: string) {
    setBusy(method);
    setNote(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/discord`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      setNote({ tone: "error", text: (res && (await res.json().catch(() => ({}))).error) || "Couldn't save. Check your connection and try again." });
      return false;
    }
    if (done) setNote({ tone: "success", text: done });
    router.refresh();
    return true;
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">Discord</h2>
        {connected && <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">Connected</span>}
      </div>
      <p className="mt-1 text-sm text-muted">
        Post this tournament’s news to a Discord channel: sign-ups opening, the start, announcements, results and the final placements. Reminders go out by themselves too: 2 hours before sign-ups close, and 30 minutes before each scheduled match.
      </p>

      {editing ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("PUT", { url }, "Connected. Check your channel for a message from Laurel.")) {
              setUrl("");
              setEditing(false);
            }
          }}
        >
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>In Discord, open the channel’s settings (the gear), then <span className="font-medium text-ink">Integrations → Webhooks → New Webhook</span>.</li>
            <li>
              Press <span className="font-medium text-ink">Copy Webhook URL</span> and paste it here. Keep it private: anyone with it can post in that channel.
            </li>
          </ol>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/…"
              aria-label="Discord webhook link"
              autoComplete="off"
              className="min-w-0 flex-1 font-mono text-sm"
            />
            <Button type="submit" variant="accent" disabled={busy !== null || !url.trim()}>
              {busy === "PUT" ? "Connecting…" : "Connect"}
            </Button>
            {connected && (
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="mt-4 space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={results}
              disabled={busy !== null}
              onChange={(e) => call("PUT", { results: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[var(--c-accent)]"
            />
            <span>
              <span className="font-medium text-ink">Post every match result</span>
              <span className="block text-muted">Off: only sign-ups, the start, announcements and the final placements.</span>
            </span>
          </label>
          {series && (
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={games}
                disabled={busy !== null}
                onChange={(e) => call("PUT", { games: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[var(--c-accent)]"
              />
              <span>
                <span className="font-medium text-ink">Post each game of a series</span>
                <span className="block text-muted">“Game 2 · Hawks win · Owls 1 – 1 Hawks”, as you enter games one by one.</span>
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => call("POST", undefined, "Test message sent.")}>
              {busy === "POST" ? "Sending…" : "Send a test message"}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setEditing(true)}>
              Change channel
            </Button>
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => call("DELETE", undefined, "Disconnected.")}>
              Disconnect
            </Button>
          </div>
        </div>
      )}
      {note && (
        <Alert tone={note.tone} className="mt-4">
          {note.text}
        </Alert>
      )}
    </Card>
  );
}
