"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * A date and time in the viewer's own time zone. The server doesn't know that zone, so the
 * server render (and hydration) shows UTC, then the browser switches to local time.
 */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  const date = new Date(iso);
  const options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  const text = inBrowser
    ? new Intl.DateTimeFormat(undefined, options).format(date)
    : `${new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(date)} UTC`;
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
