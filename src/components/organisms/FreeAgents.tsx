"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorText } from "../atoms/Alert";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Select } from "../atoms/Input";

type Team = { name: string; have: number };

/**
 * Squads before the start: people who signed up without a team. Everyone sees the list (captains
 * can recruit them); the organizer can put each on a team, make new teams from them, or remove them.
 */
export function FreeAgents({
  tournamentId,
  agents,
  teams,
  teamSize,
  maxRoster,
  canManage,
}: {
  tournamentId: string;
  agents: { name: string; role: string | null }[];
  teams: Team[];
  teamSize: number;
  maxRoster: number;
  canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Record<string, string>>({});
  // Teams short of players first: they need free agents most.
  const open = [...teams]
    .filter((t) => t.have < maxRoster)
    .sort(
      (a, b) =>
        Number(b.have < teamSize) - Number(a.have < teamSize) ||
        a.have - b.have,
    );
  const canMake = Math.floor(agents.length / teamSize);

  async function call(tag: string, init: RequestInit) {
    setBusy(tag);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${tournamentId}/free-agents`, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      if (!res.ok)
        return setError(
          (await res.json().catch(() => ({}))).error ??
            "Something went wrong. Try again.",
        );
      router.refresh();
    } catch {
      setError(
        "Couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card tone={canManage ? "outlined" : "default"} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Looking for a team{" "}
            <span className="font-sans text-sm font-normal text-subtle">
              ({agents.length})
            </span>
          </h2>
          <p className="mt-1 max-w-prose text-sm text-muted">
            {canManage
              ? "Free agents signed up on their own. Put them on a team that's short, or make new teams from them."
              : "These players signed up without a team. Captains: send one your team invite link to recruit them."}
          </p>
        </div>
        {canManage && canMake > 0 && (
          <Button
            size="sm"
            variant="accent"
            disabled={busy !== null}
            onClick={() =>
              call("make", {
                method: "POST",
                body: JSON.stringify({ makeTeams: true }),
              })
            }
          >
            {busy === "make"
              ? "Making teams…"
              : `Make ${canMake} new ${canMake === 1 ? "team" : "teams"} from them`}
          </Button>
        )}
      </div>

      <ul
        className={
          canManage
            ? "divide-y divide-line rounded-xl border border-line"
            : "flex flex-wrap gap-2"
        }
      >
        {agents.map(({ name, role }) =>
          canManage ? (
            <li
              key={name}
              className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap"
            >
              <span className="w-full min-w-0 truncate text-sm font-medium text-ink sm:w-auto sm:flex-1">
                {name}
                {role && <span className="ml-1.5 font-normal text-muted">· {role}</span>}
              </span>
              {open.length > 0 ? (
                <>
                  <div className="min-w-0 flex-1 sm:w-60 sm:flex-none">
                    <Select
                      compact
                      aria-label={`Team for ${name}`}
                      value={target[name] ?? ""}
                      onChange={(e) =>
                        setTarget({ ...target, [name]: e.target.value })
                      }
                    >
                      <option value="">Pick a team…</option>
                      {open.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name} ({t.have}/{teamSize}
                          {t.have >= teamSize ? ", as sub" : ""})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy !== null || !target[name]}
                    onClick={() =>
                      call(name, {
                        method: "POST",
                        body: JSON.stringify({ name, team: target[name] }),
                      })
                    }
                  >
                    {busy === name ? "Adding…" : "Add"}
                  </Button>
                </>
              ) : (
                <span className="text-xs text-subtle">No team has room</span>
              )}
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  call(`rm-${name}`, {
                    method: "DELETE",
                    body: JSON.stringify({ name }),
                  })
                }
                className="rounded px-1 text-xs font-medium text-muted hover:text-danger"
                aria-label={`Remove ${name}`}
              >
                Remove
              </button>
            </li>
          ) : (
            <li
              key={name}
              className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink"
            >
              {name}
              {role && <span className="ml-1 text-muted">· {role}</span>}
            </li>
          ),
        )}
      </ul>
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
