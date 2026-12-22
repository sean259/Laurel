"use client";

import { useRef, useState } from "react";
import { Button } from "../atoms/Button";

const W = 1500;
const H = 500; // 3:1, the shape of the tournament header

/** Crops an image to 3:1 from the middle and shrinks it to 1500×500, as WebP (or JPEG). */
async function prepare(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.max(W / img.width, H / img.height);
  const sw = W / scale;
  const sh = H / scale;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H);
  img.close();
  const as = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  const webp = await as("image/webp", 0.8);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await as("image/jpeg", 0.82);
  if (!jpeg) throw new Error("Couldn't read that image.");
  return jpeg;
}

/** Owner, when editing: upload, replace or remove the tournament's banner (saved right away). */
export function BannerUpload({ tournamentId, bannerAt }: { tournamentId: string; bannerAt: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(bannerAt);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy("upload");
    setError(null);
    try {
      const body = await prepare(file);
      const res = await fetch(`/api/tournaments/${tournamentId}/banner`, { method: "PUT", headers: { "Content-Type": body.type }, body });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't upload it.");
      setVersion(new Date().toISOString());
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Couldn't read that image. Try a JPEG or PNG.");
    }
    setBusy(null);
    if (input.current) input.current.value = "";
  }

  async function remove() {
    setBusy("remove");
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/banner`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setVersion(null);
    else setError("Couldn't remove it. Check your connection and try again.");
    setBusy(null);
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/1] overflow-hidden rounded-2xl border border-dashed border-line-strong bg-surface-sunken">
        {version ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/tournaments/${tournamentId}/banner?v=${encodeURIComponent(version)}`} alt="Tournament banner" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center px-4 text-center text-sm text-muted">No banner yet. A wide image works best (3:1, like 1500×500).</div>
        )}
        {busy === "upload" && <div className="absolute inset-0 grid place-items-center bg-black/50 text-sm font-medium text-white">Uploading…</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" id="banner-file" aria-label="Banner image" tabIndex={-1} onChange={(e) => upload(e.target.files?.[0])} />
        <Button type="button" variant="secondary" size="sm" disabled={busy !== null} onClick={() => input.current?.click()}>
          {version ? "Replace banner" : "Upload a banner"}
        </Button>
        {version && (
          <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={remove}>
            {busy === "remove" ? "Removing…" : "Remove"}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">Saved right away. It&apos;s cropped to 3:1 from the middle and shrunk so pages stay fast.</p>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
