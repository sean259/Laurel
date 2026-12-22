"use client";

import { useState } from "react";
import { Card } from "../atoms/Card";
import { Select } from "../atoms/Input";
import { CopyField } from "../molecules/CopyField";
import { Field } from "../molecules/Field";

const VIEWS = [
  {
    value: "auto",
    label: "Automatic",
    hint: "“Starting soon” before the start, the current match while it runs, then the results.",
  },
  {
    value: "scoreboard",
    label: "Scoreboard",
    hint: "A score bar along the bottom of the screen, see-through around it.",
  },
  {
    value: "bracket",
    label: "Bracket",
    hint: "The whole bracket on a dark panel.",
  },
  {
    value: "standings",
    label: "Standings",
    hint: "The standings table (round robin, Swiss and groups).",
  },
  {
    value: "results",
    label: "Results",
    hint: "The champion and final placements, once it's over.",
  },
] as const;

/**
 * Organizers: the link for a stream overlay (app/tournaments/[id]/overlay) to add to OBS as a
 * browser source. It updates by itself as results come in.
 */
export function StreamOverlay({
  url,
  hasStandings,
  matches,
  isPrivate,
}: {
  /** The overlay page's full address. */
  url: string;
  hasStandings: boolean;
  /** Matches the scoreboard can be pinned to. */
  matches: { id: string; label: string }[];
  isPrivate: boolean;
}) {
  const [view, setView] = useState<string>("auto");
  const [match, setMatch] = useState("");
  const [solid, setSolid] = useState(false);
  const [size, setSize] = useState("1");
  const views = VIEWS.filter((v) => v.value !== "standings" || hasStandings);
  const params = new URLSearchParams();
  if (view !== "auto") params.set("view", view);
  if (view === "scoreboard" && match) params.set("match", match);
  if (solid) params.set("bg", "solid");
  if (size !== "1") params.set("zoom", size);
  const link = params.size ? `${url}?${params}` : url;

  return (
    <Card>
      <h2 className="font-display text-xl font-semibold text-ink">
        Stream overlay
      </h2>
      <p className="mt-1 text-sm text-muted">
        Show the score or bracket on your stream. In OBS, add a{" "}
        <span className="font-medium text-ink">Browser</span> source, paste the
        link, and set it to 1920 × 1080. It updates by itself within a few
        seconds.
      </p>
      {isPrivate ? (
        <p className="mt-4 rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted">
          Private tournaments can’t be shown in OBS. Make it unlisted in Edit to
          use an overlay.
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Show"
              hint={views.find((v) => v.value === view)?.hint}
            >
              <Select value={view} onChange={(e) => setView(e.target.value)}>
                {views.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </Field>
            {view === "scoreboard" && (
              <Field
                label="Match"
                hint="Following the current match moves on by itself when you enter a result."
              >
                <Select
                  value={match}
                  onChange={(e) => setMatch(e.target.value)}
                >
                  <option value="">Follow the current match</option>
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
          <Field label="Size" hint="Make it smaller if a big bracket doesn’t fit on screen.">
            <Select value={size} onChange={(e) => setSize(e.target.value)} className="sm:max-w-xs">
              <option value="0.6">Smallest</option>
              <option value="0.8">Smaller</option>
              <option value="1">Normal</option>
              <option value="1.25">Bigger</option>
            </Select>
          </Field>
          {view !== "scoreboard" && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={solid}
                onChange={(e) => setSolid(e.target.checked)}
                className="h-4 w-4 accent-[var(--c-accent)]"
              />
              Dark background instead of see-through (for a full-screen scene)
            </label>
          )}
          <CopyField value={link} label="Overlay link" />
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-sm font-medium text-accent-ink hover:underline"
          >
            Preview the overlay ↗
          </a>
        </div>
      )}
    </Card>
  );
}
