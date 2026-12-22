"use client";

import { useEffect, useId, useRef, useState } from "react";

export type OrganizerTab = {
  id: string;
  label: string;
  /** A small count on the tab, e.g. results waiting or unpaid entries. */
  badge?: number;
  /** What the badge counts, for screen readers and the tooltip: "unpaid". */
  badgeLabel?: string;
  content: React.ReactNode;
};

/**
 * Tabs for the organizer's tournament page. Every panel is rendered (hidden ones with `hidden`),
 * so forms keep their state when switching and live updates refresh them all. The open tab is
 * kept in the address (#players), and links to something inside another tab (#rules, #match-…)
 * open that tab first.
 */
export function OrganizerTabs({
  tabs,
  initial,
  prefixes = {},
}: {
  tabs: OrganizerTab[];
  initial: string;
  /** Links whose target may not be on the page yet open a tab by prefix, e.g. { "match-": "bracket" }. */
  prefixes?: Record<string, string>;
}) {
  const [active, setActive] = useState(initial);
  const base = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Only the tab ids matter here; live updates re-render with new tab contents, which mustn't re-scroll.
  const ids = tabs.map((t) => t.id).join(" ");
  const routes = JSON.stringify(prefixes);
  useEffect(() => {
    const follow = () => {
      const hash = decodeURIComponent(location.hash.slice(1));
      if (!hash) return;
      if (ids.split(" ").includes(hash)) return setActive(hash);
      const target = document.getElementById(hash);
      const panel = target?.closest<HTMLElement>("[data-tab]");
      if (target && panel?.dataset.tab) {
        setActive(panel.dataset.tab);
        requestAnimationFrame(() => target.scrollIntoView({ block: "center" }));
        return;
      }
      const byPrefix: Record<string, string> = JSON.parse(routes);
      const prefix = Object.keys(byPrefix).find((p) => hash.startsWith(p));
      if (prefix) setActive(byPrefix[prefix]);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [ids, routes]);

  function open(id: string, focus = false) {
    setActive(id);
    history.replaceState(null, "", id === initial ? location.pathname + location.search : `#${id}`);
    if (focus) buttons.current[tabs.findIndex((t) => t.id === id)]?.focus();
  }

  function onKey(e: React.KeyboardEvent, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (step) {
      e.preventDefault();
      open(tabs[(index + step + tabs.length) % tabs.length].id, true);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      open(tabs[e.key === "Home" ? 0 : tabs.length - 1].id, true);
    }
  }

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-4 border-b border-line bg-canvas/85 px-4 backdrop-blur sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Organizer sections" className="-mb-px flex overflow-x-auto sm:gap-1">
          {tabs.map((t, i) => {
            const selected = t.id === active;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${t.id}`}
                aria-controls={`${base}-panel-${t.id}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => open(t.id)}
                onKeyDown={(e) => onKey(e, i)}
                title={t.badge && t.badgeLabel ? `${t.badge} ${t.badgeLabel}` : undefined}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 sm:gap-2 sm:px-4 text-sm font-medium transition-colors focus-visible:outline-offset-[-4px] ${
                  selected ? "border-accent text-ink" : "border-transparent text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {t.label}
                {!!t.badge && (
                  <span className="min-w-5 rounded-full bg-accent px-1.5 py-px text-center text-[11px] font-semibold tabular-nums text-on-accent">
                    {t.badge}
                    {t.badgeLabel && <span className="sr-only"> {t.badgeLabel}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        {tabs.map((t) => (
          <div
            key={t.id}
            role="tabpanel"
            id={`${base}-panel-${t.id}`}
            aria-labelledby={`${base}-tab-${t.id}`}
            data-tab={t.id}
            hidden={t.id !== active}
            className="space-y-10 pt-8"
          >
            {t.content}
          </div>
        ))}
      </div>
    </div>
  );
}
