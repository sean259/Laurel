/**
 * The name for running a tournament again: bumps a trailing number ("Weekly Cup 3" → "Weekly
 * Cup 4", "Cup #9" → "Cup #10") or adds one ("Summer Cup" → "Summer Cup 2").
 */
export function nextName(name: string, max = 100): string {
  const m = name.trim().match(/^(.*?)(\d+)$/);
  if (m && m[2].length <= 6) return `${m[1]}${Number(m[2]) + 1}`.slice(0, max);
  const base = name.trim();
  return `${base.slice(0, max - 2)} 2`;
}
