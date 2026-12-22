"use client";

import { useState } from "react";
import { renderResultsImage, saveFile, type ResultsCard } from "@/lib/results-image";
import { buttonStyles } from "../atoms/Button";

/** Draws the final placements picture and downloads it, right from the tournament page. */
export function DownloadResultsButton({ card }: { card: ResultsCard }) {
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    const file = await renderResultsImage(card).catch(() => null);
    if (file) saveFile(file);
    else window.alert("Couldn't make the picture in this browser.");
    setBusy(false);
  }
  return (
    <button type="button" onClick={download} disabled={busy} className={buttonStyles({ variant: "secondary", size: "sm" })}>
      <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
        <path d="M10 3v10m0 0-4-4m4 4 4-4M4 15.5h12" />
      </svg>
      {busy ? "Preparing…" : "Download"}
    </button>
  );
}
