import qrcode from "qrcode-generator";

/**
 * A QR code as one SVG path (crisp at any size, prints cleanly). Dark modules use currentColor
 * on a white quiet zone, since scanners need dark-on-light even in dark mode. Works on the server
 * and in the browser.
 */
export function QrCode({ value, className, title = "QR code" }: { value: string; className?: string; title?: string }) {
  const qr = qrcode(0, "M"); // 0 = smallest version that fits; M = ~15% error correction
  qr.addData(value);
  qr.make();
  const n = qr.getModuleCount();
  const margin = 4; // the quiet zone the QR spec asks for
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.isDark(y, x)) continue;
      // Merge runs of dark modules in a row into one rectangle.
      let run = 1;
      while (x + run < n && qr.isDark(y, x + run)) run++;
      d += `M${x + margin} ${y + margin}h${run}v1h-${run}z`;
      x += run - 1;
    }
  }
  const size = n + margin * 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={title} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#111" />
    </svg>
  );
}
