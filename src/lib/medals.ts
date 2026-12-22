/** Badge colours for 1st, 2nd and 3rd place (gold, silver, bronze); later places use the neutral style. */
export const MEDAL = [
  "bg-amber-400/20 text-amber-500 ring-amber-400/40",
  "bg-zinc-300/20 text-zinc-400 ring-zinc-300/40",
  "bg-orange-400/15 text-orange-500 ring-orange-400/40",
];
export const medalClass = (place: number) => MEDAL[place - 1] ?? "bg-surface-sunken text-muted ring-line";
