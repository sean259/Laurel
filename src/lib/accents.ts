/**
 * Colors an organizer can give a tournament's pages. Each is an OKLCH hue, chroma and lightness;
 * globals.css ([data-accent]) derives the full set of accent shades from them for light and dark
 * mode. null/unknown = the site's own color (which follows the seasonal theme).
 */
export type Accent = { id: string; label: string; h: number; c: number; l: number; /** Text on a solid fill. */ on: "light" | "dark" };

export const ACCENTS: Accent[] = [
  { id: "red", label: "Red", h: 25, c: 0.2, l: 0.6, on: "light" },
  { id: "orange", label: "Orange", h: 50, c: 0.18, l: 0.72, on: "dark" },
  { id: "gold", label: "Gold", h: 85, c: 0.16, l: 0.8, on: "dark" },
  { id: "green", label: "Green", h: 150, c: 0.16, l: 0.64, on: "dark" },
  { id: "teal", label: "Teal", h: 190, c: 0.12, l: 0.66, on: "dark" },
  { id: "blue", label: "Blue", h: 255, c: 0.17, l: 0.6, on: "light" },
  { id: "purple", label: "Purple", h: 295, c: 0.18, l: 0.6, on: "light" },
  { id: "pink", label: "Pink", h: 350, c: 0.18, l: 0.68, on: "dark" },
];

export const findAccent = (id: string | null | undefined) => ACCENTS.find((a) => a.id === id);

/** Inline style that turns on a tournament's color for everything inside it (see globals.css). */
export function accentStyle(id: string | null | undefined): React.CSSProperties | undefined {
  const a = findAccent(id);
  if (!a) return undefined;
  return { "--ah": a.h, "--ac": a.c, "--al": a.l, "--a-on": a.on === "light" ? "#fff" : `oklch(0.17 0.02 ${a.h})` } as React.CSSProperties;
}

/** A swatch color for pickers. */
export const swatch = (a: Accent) => `oklch(${a.l} ${a.c} ${a.h})`;
