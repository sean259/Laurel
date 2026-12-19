"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { ErrorText } from "../atoms/Alert";
import { LocalTime } from "../molecules/LocalTime";
import { SectionHeading } from "../molecules/SectionHeading";

export type PendingReport = {
  matchId: string;
  p1: string;
  p2: string;
  score1: number;
  score2: number;
  by: string;
  at: string; // ISO
};

/** Organizer: confirm a player-reported result (saves it like any score) or reject it. */
export function ReportDecision({ matchId, score1, score2, compact = false }: { matchId: string; score1: number; score2: number; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(kind: "confirm" | "reject") {
    setBusy(kind);
    setError(null);
    const res =
      kind === "confirm"
        ? await fetch(`/api/matches/${matchId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ score1, score2 }),
          })
        : await fetch(`/api/matches/${matchId}/report`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Failed");
      return;
    }
    router.refresh();
  }

  return (
    <div className={compact ? "" : "flex flex-col items-start gap-1.5 sm:items-end"}>
      <div className="flex gap-2">
        <Button size="sm" variant="accent" onClick={() => act("confirm")} disabled={busy !== null}>
          {busy === "confirm" ? "Saving…" : "Confirm"}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => act("reject")} disabled={busy !== null}>
          {busy === "reject" ? "Rejecting…" : "Reject"}
        </Button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

/** Organizer: every result players sent in that still needs a decision. */
export function ReportsToConfirm({ reports }: { reports: PendingReport[] }) {
  if (reports.length === 0) return null;
  return (
    <section>
      <SectionHeading
        title="Results to confirm"
        count={reports.length}
        description="Players sent these in. Nothing changes in the bracket until you confirm."
      />
      <Card tone="accent" padding="none" className="divide-y divide-accent-line">
        {reports.map((r) => (
          <div key={r.matchId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="font-medium text-ink">
                {r.p1} <span className="tabular-nums font-semibold">{r.score1}</span>
                <span className="mx-1.5 text-subtle">–</span>
                <span className="tabular-nums font-semibold">{r.score2}</span> {r.p2}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Reported by {r.by} · <LocalTime iso={r.at} />
              </p>
            </div>
            <ReportDecision matchId={r.matchId} score1={r.score1} score2={r.score2} />
          </div>
        ))}
      </Card>
    </section>
  );
}
