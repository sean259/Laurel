/**
 * The link-preview images, drawn with Satori: the frame, the logo, this month's season colors,
 * the general Laurel card and the per-tournament card. Satori only understands flexbox and
 * inline styles, so there are no Tailwind classes here.
 */
import type { ReactNode } from "react";
import type { TournamentCard } from "../../src/lib/card";

export const SIZE = { width: 1200, height: 630 };

// Same paths as src/components/atoms/LaurelMark.tsx.
const STEM = "M18.4 29.8Q1.2 25.5 7.4 6.8";
const LEAVES =
  "M15.2 28.8Q11.3 27.1 8.8 30.6Q12.8 32.3 15.2 28.8ZM10.6 26.3Q7.6 23.6 4.4 26.1Q7.5 28.8 10.6 26.3ZM7.5 22.8Q5.8 19.4 2.2 20.6Q3.9 24 7.5 22.8ZM6 18.4Q5.6 14.8 2.1 14.7Q2.4 18.2 6 18.4ZM5.9 13.1Q6.6 9.8 3.4 8.7Q2.8 12 5.9 13.1ZM12.5 27.5Q13.1 24.1 9.8 22.8Q9.2 26.2 12.5 27.5ZM8.7 24.5Q10.4 21.6 7.9 19.5Q6.2 22.3 8.7 24.5ZM6.5 20.5Q8.9 18.6 7.5 15.9Q5 17.7 6.5 20.5ZM5.8 15.6Q8.5 14.7 8 11.8Q5.3 12.7 5.8 15.6ZM7.3 7.2Q9.9 5.1 8.4 2.1Q5.8 4.2 7.3 7.2Z";
const STAR = "M16 2.4Q16.6 5.4 19.6 6Q16.6 6.6 16 9.6Q15.4 6.6 12.4 6Q15.4 5.4 16 2.4Z";

/**
 * Accent and background tint per month, matching the seasonal themes in globals.css
 * (January first). The image is made once per share, so it uses the server's month.
 */
const SEASONS: { accent: string; glow: string; bg: string }[] = [
  { accent: "#8fb8f0", glow: "#3b5ea8", bg: "#0e1220" }, // New Year
  { accent: "#f07a9a", glow: "#a8325a", bg: "#1a0d14" }, // Valentine's
  { accent: "#5fd08a", glow: "#1f7a46", bg: "#0b1710" }, // St. Patrick's
  { accent: "#d9a0e6", glow: "#7d3f96", bg: "#160e1a" }, // Spring
  { accent: "#e6e07a", glow: "#7a8a2a", bg: "#14150c" }, // Bloom
  { accent: "#f5a742", glow: "#a8561c", bg: "#1a120a" }, // Summer
  { accent: "#4fd1c5", glow: "#1d7a72", bg: "#0a1716" }, // Tropical
  { accent: "#6aa8f0", glow: "#2a5aa8", bg: "#0b1220" }, // Ocean
  { accent: "#a99af0", glow: "#5040a8", bg: "#110e1f" }, // Harvest Moon
  { accent: "#f0a050", glow: "#a8501c", bg: "#1a110a" }, // Autumn
  { accent: "#ff9a3c", glow: "#7a2ab0", bg: "#140a1e" }, // Halloween
  { accent: "#ef4444", glow: "#166a3a", bg: "#0a140e" }, // Christmas
];
export const season = () => SEASONS[new Date().getUTCMonth()];

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" };
let fontsPromise: Promise<OgFont[]> | null = null;

/**
 * The site fonts (Fraunces SemiBold for titles, Inter for text), fetched from Google Fonts once
 * per server instance: bundling them would count against the Worker size limit. Google serves
 * TTF, which Satori needs, to a client without a modern User-Agent. Returns undefined if they
 * can't be fetched: Satori has no built-in font, so the caller can't draw.
 */
export async function ogFonts(): Promise<OgFont[] | undefined> {
  fontsPromise ??= (async () => {
    try {
      const css = await (
        await fetch("https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Inter:wght@400;600")
      ).text();
      const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => ({
        name: m[1].match(/font-family:\s*'([^']+)'/)?.[1],
        weight: Number(m[1].match(/font-weight:\s*(\d+)/)?.[1]),
        url: m[1].match(/src:\s*url\(([^)]+)\)/)?.[1],
      }));
      const loaded = await Promise.all(
        faces
          .filter((f) => f.name && f.url && (f.weight === 400 || f.weight === 600))
          .map(async (f) => {
            const res = await fetch(f.url!);
            if (!res.ok) throw new Error("font fetch failed");
            return { name: f.name!, data: await res.arrayBuffer(), weight: f.weight as 400 | 600, style: "normal" as const };
          }),
      );
      return loaded;
    } catch {
      return [];
    }
  })();
  const fonts = await fontsPromise;
  if (fonts.length === 0) fontsPromise = null; // try again next time
  return fonts.length ? fonts : undefined;
}

function Mark({ size, color }: { size: number; color: string }) {
  const branch = (
    <>
      <path d={STEM} fill="none" stroke={color} strokeWidth="1.1" strokeLinecap="round" />
      <path d={LEAVES} fill={color} />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      {branch}
      <g transform="translate(32 0) scale(-1 1)">{branch}</g>
      <path d={STAR} fill={color} />
    </svg>
  );
}

/** The page every preview is drawn on: dark panel, seasonal glow, logo top left, optional pill top right. */
export function OgFrame({ pill, children }: { pill?: ReactNode; children: ReactNode }) {
  const s = season();
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "56px 64px",
        backgroundColor: s.bg,
        backgroundImage: `radial-gradient(circle at 92% 0%, ${s.glow} 0%, transparent 55%)`,
        color: "#fafaf9",
        fontFamily: "Inter",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 18,
              backgroundColor: s.accent,
            }}
          >
            <Mark size={46} color="#1c1917" />
          </div>
          <span style={{ fontFamily: "Fraunces", fontSize: 40, fontWeight: 600 }}>Laurel</span>
        </div>
        {pill}
      </div>
      {children}
    </div>
  );
}

export function Pill({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "live" | "muted" }) {
  const s = season();
  const color = tone === "live" ? "#4ade80" : tone === "muted" ? "#d6d3d1" : s.accent;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 24px",
        borderRadius: 999,
        border: `2px solid ${color}`,
        color,
        fontSize: 28,
      }}
    >
      {tone === "live" && <div style={{ width: 14, height: 14, borderRadius: 999, backgroundColor: color }} />}
      {children}
    </div>
  );
}

/** The general Laurel card: the default preview, and the one private tournaments get. */
export function SiteCard() {
  const s = season();
  return (
    <OgFrame>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: 96, fontWeight: 600, lineHeight: 1.05 }}>
          Where champions
        </div>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: 96, fontWeight: 600, lineHeight: 1.05 }}>
          are <span style={{ color: s.accent, marginLeft: 24 }}>crowned</span>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 34, color: "#d6d3d1" }}>
          Free brackets for any game or sport. Share a link, players sign up.
        </div>
      </div>
    </OgFrame>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A tournament: name, facts, where it's at (champion, progress or sign-ups) and latest results or roster. */
export function TournamentImage({ t }: { t: TournamentCard }) {
  const s = season();
  const pill =
    t.status === "IN_PROGRESS" ? (
      <Pill tone="live">Live</Pill>
    ) : t.status === "COMPLETED" ? (
      <Pill tone="muted">Completed</Pill>
    ) : t.signupsOpen ? (
      <Pill>Sign-ups open</Pill>
    ) : (
      <Pill tone="muted">Upcoming</Pill>
    );

  const title = clip(t.name, 60);
  const titleSize = title.length <= 18 ? 92 : title.length <= 32 ? 74 : 58;

  let summary: ReactNode;
  if (t.champion) {
    summary = (
      <Column>
        <Label>Champion</Label>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: 54, fontWeight: 600 }}>{clip(t.champion, 26)}</div>
      </Column>
    );
  } else if (t.status === "IN_PROGRESS" && t.total > 0) {
    summary = (
      <Column>
        <Label>Progress</Label>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 600 }}>
          {t.played} of {plural(t.total, "match")} played
        </div>
        <div style={{ display: "flex", width: 420, height: 12, marginTop: 18, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.15)" }}>
          <div style={{ display: "flex", width: `${Math.max(3, (t.played / t.total) * 100)}%`, height: 12, borderRadius: 999, backgroundColor: s.accent }} />
        </div>
      </Column>
    );
  } else {
    summary = (
      <Column>
        <Label>{t.signupsOpen ? "Sign up with the link" : "Players"}</Label>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 600 }}>
          {t.maxEntries ? `${Math.min(t.count, t.maxEntries)} of ${t.maxEntries} spots taken` : `${plural(t.count, "player")} signed up`}
        </div>
      </Column>
    );
  }

  let side: ReactNode = null;
  if (t.latest.length > 0) {
    side = (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, width: 470 }}>
        {t.latest.map((m, i) => (
          <div
            key={i}
            style={{ display: "flex", flexDirection: "column", borderRadius: 16, border: "2px solid rgba(255,255,255,0.12)", backgroundColor: "rgba(255,255,255,0.05)" }}
          >
            <Row name={m.p1} score={m.s1} won={m.winner === 1} accent={s.accent} />
            <Row name={m.p2} score={m.s2} won={m.winner === 2} accent={s.accent} />
          </div>
        ))}
      </div>
    );
  } else if (t.roster.length > 0) {
    side = (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, width: 470, justifyContent: "flex-end" }}>
        {t.roster.map((n, i) => (
          <div key={i} style={{ display: "flex", padding: "8px 18px", borderRadius: 999, backgroundColor: "rgba(255,255,255,0.1)", fontSize: 24 }}>
            {clip(n, 16)}
          </div>
        ))}
        {t.rosterCount > t.roster.length && (
          <div style={{ display: "flex", padding: "8px 18px", borderRadius: 999, border: `2px solid ${s.accent}`, color: s.accent, fontSize: 24 }}>
            +{t.rosterCount - t.roster.length} more
          </div>
        )}
      </div>
    );
  }

  return (
    <OgFrame pill={pill}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 44 }}>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: titleSize, fontWeight: 600, lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 30, color: "#d6d3d1" }}>{t.facts.join("  ·  ")}</div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: "auto", gap: 32 }}>
        {summary}
        {side}
      </div>
    </OgFrame>
  );
}

function Column({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column" }}>{children}</div>;
}

function Label({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", marginBottom: 8, fontSize: 22, fontWeight: 600, letterSpacing: 4, textTransform: "uppercase", color: season().accent }}>
      {children}
    </div>
  );
}

function Row({ name, score, won, accent }: { name: string; score: number | null; won: boolean; accent: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 20px", fontSize: 26, color: won ? "#fafaf9" : "#a8a29e" }}>
      <span style={{ display: "flex", fontWeight: won ? 600 : 400 }}>{clip(name, 22)}</span>
      <span style={{ display: "flex", fontWeight: 600, color: won ? accent : "#a8a29e" }}>{score ?? ""}</span>
    </div>
  );
}
