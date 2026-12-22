import { LEAVES, STAR, STEM } from "@/components/atoms/LaurelMark";

/** One finishing place on the results picture. */
export type ResultRow = { label: string; place: number; names: string[]; prize: string | null };

/** Everything the results picture shows. */
export type ResultsCard = {
  name: string;
  /** "Mobile Legends (MLBB) · Single elimination" */
  details: string;
  finishedAt: string;
  rows: ResultRow[];
  /** The tournament page, printed small at the bottom. */
  url: string;
  /** Private tournaments: no link printed. */
  shareable: boolean;
  /** The tournament's color as an OKLCH hue (lib/accents.ts); default red. */
  hue?: number;
  /** "Finals MVP: Ana" (lib/mvp.ts), shown in the champion card. */
  mvp?: string | null;
};

export const W = 1080;
export const H = 1350; // 4:5, fits Facebook and Instagram feeds
const PAD = 80;
const MEDALS = ["#f5b82e", "#c9ccd3", "#f08a4b"];

/** The CSS font stack behind a next/font variable, so the picture uses the site's fonts. */
const fontFrom = (variable: string, fallback: string) => {
  const v = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return v ? `${v}, ${fallback}` : fallback;
};

/** Cuts text to fit a width, ending with "…". */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Splits text into at most `lines` lines that fit a width (the last one cut with "…"). */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else {
      out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  if (out.length <= lines) return out.map((l) => fit(ctx, l, max));
  return [...out.slice(0, lines - 1), fit(ctx, out.slice(lines - 1).join(" "), max)];
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  for (const mirror of [false, true]) {
    ctx.save();
    if (mirror) {
      ctx.translate(32, 0);
      ctx.scale(-1, 1);
    }
    ctx.stroke(new Path2D(STEM));
    ctx.fill(new Path2D(LEAVES));
    ctx.restore();
  }
  ctx.fill(new Path2D(STAR));
  ctx.restore();
}

async function draw(canvas: HTMLCanvasElement, p: ResultsCard) {
  const sans = fontFrom("--font-inter", "system-ui, sans-serif");
  const display = fontFrom("--font-fraunces", "Georgia, serif");
  await Promise.all([document.fonts.load(`600 64px ${display}`), document.fonts.load(`500 28px ${sans}`), document.fonts.load(`700 28px ${sans}`)]).catch(() => {});

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const inner = W - PAD * 2;

  // Background: near-black with a warm glow at the top.
  ctx.fillStyle = "#111014";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 900);
  const hue = p.hue ?? 25;
  glow.addColorStop(0, `oklch(0.6 0.2 ${hue} / 0.35)`);
  glow.addColorStop(1, `oklch(0.6 0.2 ${hue} / 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  drawMark(ctx, W / 2 - 44, 70, 88, `oklch(0.66 0.2 ${hue})`);

  ctx.fillStyle = `oklch(0.74 0.15 ${hue})`;
  ctx.font = `700 24px ${sans}`;
  ctx.letterSpacing = "6px";
  ctx.fillText("FINAL RESULTS", W / 2 + 3, 212);
  ctx.letterSpacing = "0px";

  // Tournament name: up to two lines, smaller type for long names.
  let size = 66;
  let title: string[] = [];
  for (; size >= 44; size -= 6) {
    ctx.font = `600 ${size}px ${display}`;
    title = wrap(ctx, p.name, inner, 2);
    if (title.every((l) => !l.endsWith("…"))) break;
  }
  ctx.fillStyle = "#ffffff";
  let y = 282 + size * 0.2;
  for (const line of title) {
    ctx.fillText(line, W / 2, y);
    y += size * 1.12;
  }
  const date = new Date(p.finishedAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  ctx.font = `500 27px ${sans}`;
  ctx.fillStyle = "#a1a1aa";
  ctx.fillText(fit(ctx, [p.details, date].filter(Boolean).join(" · "), inner), W / 2, y + 2);
  y += 52;

  // Champion card.
  const [first, ...rest] = p.rows;
  if (first) {
    const cardH = 196 + (first.prize ? 34 : 0) + (p.mvp ? 40 : 0);
    pill(ctx, PAD, y, inner, cardH, 32);
    const card = ctx.createLinearGradient(0, y, 0, y + cardH);
    card.addColorStop(0, "rgba(245,184,46,0.20)");
    card.addColorStop(1, "rgba(245,184,46,0.06)");
    ctx.fillStyle = card;
    ctx.fill();
    ctx.strokeStyle = "rgba(245,184,46,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = MEDALS[0];
    ctx.font = `700 24px ${sans}`;
    ctx.letterSpacing = "5px";
    ctx.fillText("🏆  CHAMPION", W / 2 + 2, y + 56);
    ctx.letterSpacing = "0px";
    let cs = 76;
    const champ = first.names.join(" & ");
    for (; cs > 40; cs -= 4) {
      ctx.font = `600 ${cs}px ${display}`;
      if (ctx.measureText(champ).width <= inner - 80) break;
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fit(ctx, champ, inner - 80), W / 2, y + 96 + cs * 0.62);
    if (first.prize) {
      ctx.font = `600 26px ${sans}`;
      ctx.fillStyle = "#fcd34d";
      ctx.fillText(fit(ctx, first.prize, inner - 80), W / 2, y + cardH - 30 - (p.mvp ? 40 : 0));
    }
    if (p.mvp) {
      ctx.font = `600 25px ${sans}`;
      ctx.fillStyle = "#e4e4e7";
      ctx.fillText(fit(ctx, `★  ${p.mvp}`, inner - 80), W / 2, y + cardH - 30);
    }
    y += cardH + 28;
  }

  // Everyone else, as many rows as fit above the footer.
  const footerTop = H - 120;
  // Few entries: taller rows so the card is filled; many: as many 78px rows as fit.
  const rowH = rest.length ? Math.min(104, Math.max(78, Math.floor((footerTop - y) / rest.length))) : 78;
  const room = Math.max(0, Math.floor((footerTop - y) / rowH));
  const shown = rest.length > room ? rest.slice(0, Math.max(0, room - 1)) : rest;
  ctx.textAlign = "left";
  for (const r of shown) {
    const color = MEDALS[r.place - 1] ?? "#a1a1aa";
    ctx.font = `700 26px ${sans}`;
    const badgeW = Math.max(96, ctx.measureText(r.label).width + 36);
    const mid = y + rowH / 2;
    pill(ctx, PAD, mid - 25, badgeW, 50, 16);
    ctx.fillStyle = r.place <= 3 ? `${color}26` : "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(r.label, PAD + badgeW / 2, mid + 9);
    ctx.textAlign = "left";

    let prizeW = 0;
    if (r.prize) {
      ctx.font = `600 24px ${sans}`;
      const text = fit(ctx, r.prize, 280);
      prizeW = ctx.measureText(text).width + 24;
      ctx.fillStyle = "#fcd34d";
      ctx.textAlign = "right";
      ctx.fillText(text, W - PAD, mid + 9);
      ctx.textAlign = "left";
    }
    ctx.font = `${r.place <= 3 ? 600 : 500} 32px ${sans}`;
    ctx.fillStyle = r.place <= 3 ? "#ffffff" : "#e4e4e7";
    ctx.fillText(fit(ctx, r.names.join(", "), inner - badgeW - 28 - prizeW), PAD + badgeW + 28, mid + 11);

    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(PAD, y + rowH - 1, inner, 1);
    y += rowH;
  }
  if (shown.length < rest.length) {
    const more = rest.slice(shown.length).reduce((n, r) => n + r.names.length, 0);
    ctx.font = `500 26px ${sans}`;
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText(`+ ${more} more ${more === 1 ? "entry" : "entries"}`, PAD, y + 46);
  }

  // Footer.
  ctx.textAlign = "center";
  ctx.font = `600 24px ${sans}`;
  ctx.fillStyle = "#71717a";
  ctx.fillText(p.shareable ? fit(ctx, p.url.replace(/^https?:\/\//, ""), inner) : "Brackets by Laurel", W / 2, H - 58);
}


/** Draws the results picture and returns it as a PNG file. Browser only. */
export async function renderResultsImage(card: ResultsCard): Promise<File | null> {
  const canvas = document.createElement("canvas");
  await draw(canvas, card);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) return null;
  const slug = card.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "tournament";
  return new File([blob], `${slug}-results.png`, { type: "image/png" });
}

/** Saves a file through a temporary download link. */
export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
