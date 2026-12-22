/** Badge colours for 1st, 2nd and 3rd place (gold, silver, bronze); later places use the neutral style. */
export const MEDAL = [
  // Darker text in light mode, so the badges stay readable on white.
  "bg-amber-400/20 text-amber-700 ring-amber-400/40 dark:text-amber-400",
  "bg-zinc-300/30 text-zinc-600 ring-zinc-400/40 dark:text-zinc-300",
  "bg-orange-400/15 text-orange-700 ring-orange-400/40 dark:text-orange-400",
];
export const medalClass = (place: number) => MEDAL[place - 1] ?? "bg-surface-sunken text-muted ring-line";
