import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { LaurelMark } from "@/components/atoms/LaurelMark";
import { LocalTime } from "@/components/molecules/LocalTime";
import { QrCode } from "@/components/molecules/QrCode";
import { PrintButton } from "@/components/molecules/PrintButton";
import { getDb } from "@/lib/db";
import { formatLabel } from "@/lib/formats";
import { signupState } from "@/lib/signups";
import { isSquads } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Poster", robots: { index: false, follow: false } };

/**
 * A printable page for venues: big QR code to the sign-up page while sign-ups are open, otherwise
 * to the tournament page so people can follow the bracket. Not available for private tournaments.
 */
export default async function PosterPage({ params }: Props) {
  const { id } = await params;
  const t = await getDb().tournament.findUnique({
    where: { id },
    include: { _count: { select: { participants: true, players: true } } },
  });
  if (!t || t.visibility === "PRIVATE") notFound();

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const origin = `${h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https")}://${host}`;
  const pool = t.teamSize > 1 && !isSquads(t);
  const open = signupState(t, pool ? t._count.players : t._count.participants) === "open";
  const url = `${origin}/tournaments/${t.id}${open ? "/join" : ""}`;
  const kind = t.teamSize > 1 ? `${t.teamSize}v${t.teamSize}${isSquads(t) ? " squads" : ""}` : "Solo";

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <article className="rounded-3xl bg-white px-8 py-10 text-center text-zinc-900 shadow-sm ring-1 ring-black/5 print:shadow-none print:ring-0 sm:px-14">
        <LaurelMark className="mx-auto h-12 w-12 text-red-600" />
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">{t.name}</h1>
        <p className="mt-3 text-base text-zinc-600">
          {[t.game, formatLabel(t.format), kind].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-8 text-2xl font-semibold">{open ? "Scan to sign up" : "Scan to follow the bracket live"}</p>
        <QrCode value={url} title={open ? "QR code for the sign-up page" : "QR code for the tournament page"} className="mx-auto mt-5 w-full max-w-sm" />
        <p className="mt-4 break-all font-mono text-sm text-zinc-600">{url.replace(/^https?:\/\//, "")}</p>
        {open && t.registrationClosesAt && (
          <p className="mt-4 text-sm text-zinc-600">
            Sign-ups close <LocalTime iso={t.registrationClosesAt.toISOString()} className="font-medium text-zinc-900" />
          </p>
        )}
        <p className="mt-10 text-xs font-medium uppercase tracking-widest text-zinc-400">Brackets by Laurel</p>
      </article>
    </div>
  );
}
