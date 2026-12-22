"use client";

import { useEffect, useRef, useState } from "react";
import { H, W, renderResultsImage, saveFile, type ResultsCard } from "@/lib/results-image";
import { buttonStyles } from "../atoms/Button";

export type { ResultRow } from "@/lib/results-image";

type Props = ResultsCard;

/** Preview of the results picture with share, download and copy-link buttons. */
export function ShareResults(props: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const file = useRef<File | null>(null);

  useEffect(() => {
    let url: string | null = null;
    renderResultsImage(props).then((f) => {
      if (!f) return;
      file.current = f;
      url = URL.createObjectURL(f);
      setPreview(url);
      setCanShareFiles(!!navigator.canShare?.({ files: [f] }));
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
    // Drawn once; the page reloads with new data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function download() {
    if (file.current) saveFile(file.current);
  }

  async function share() {
    if (!file.current) return;
    try {
      await navigator.share({ files: [file.current], title: `${props.name} results`, ...(props.shareable && { text: props.url }) });
    } catch (e) {
      if ((e as Error).name !== "AbortError") download();
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(props.url);
      setNote("Link copied");
    } catch {
      setNote(props.url);
    }
    setTimeout(() => setNote(null), 2500);
  }

  const summary = props.rows.map((r) => `${r.label}: ${r.names.join(", ")}${r.prize ? ` (${r.prize})` : ""}`).join(". ");

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="overflow-hidden rounded-3xl bg-[#111014] shadow-xl ring-1 ring-line">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} width={W} height={H} alt={`${props.name} final results. ${summary}`} className="h-auto w-full" />
        ) : (
          <div className="grid aspect-[4/5] place-items-center text-sm text-zinc-400">Drawing the results…</div>
        )}
      </div>
      <div className="space-y-3 md:sticky md:top-24">
        <h1 className="font-display text-2xl font-semibold text-ink">Share the results</h1>
        <p className="text-sm text-muted">Post the picture in your group chat, Discord or Facebook page.</p>
        {canShareFiles && (
          <button type="button" onClick={share} disabled={!preview} className={buttonStyles({ variant: "accent", block: true })}>
            Share image
          </button>
        )}
        <button type="button" onClick={download} disabled={!preview} className={buttonStyles({ variant: canShareFiles ? "secondary" : "accent", block: true })}>
          Download image
        </button>
        {props.shareable && (
          <button type="button" onClick={copyLink} className={buttonStyles({ variant: "secondary", block: true })}>
            Copy link to the bracket
          </button>
        )}
        <p aria-live="polite" className="min-h-5 break-all text-center text-sm text-success">
          {note}
        </p>
      </div>
    </div>
  );
}
