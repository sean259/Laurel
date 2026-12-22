import Link from "next/link";
import { ordinal } from "@/lib/ordinal";
import { accentStyle, findAccent } from "@/lib/accents";
import { bannerUrl } from "@/lib/banner";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { formatLabel } from "@/lib/formats";
import { Badge } from "@/components/atoms/Badge";
import { ButtonLink } from "@/components/atoms/Button";
import { JoinForm } from "@/components/organisms/JoinForm";
import { CenteredPanel } from "@/components/templates/CenteredPanel";
import { LocalTime } from "@/components/molecules/LocalTime";
import { SIGNUP_CLOSED_MESSAGES, signupState } from "@/lib/signups";
import { INVITE_PATTERN } from "@/lib/player-key";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ team?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getDb().tournament.findUnique({ where: { id }, select: { name: true, visibility: true } });
  if (!t || t.visibility === "PRIVATE") return { title: "Join tournament" };
  return {
    title: `Join ${t.name}`,
    ...(t.visibility === "UNLISTED" && { robots: { index: false, follow: false } }),
  };
}

export default async function JoinPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { team: code } = await searchParams;
  const t = await getDb().tournament.findUnique({
    where: { id },
    include: { _count: { select: { participants: true, players: true } } },
  });
  if (!t || t.visibility === "PRIVATE") notFound();
  const squads = t.teamSize > 1 && t.teamMode === "SQUADS";
  const teams = t.teamSize > 1 && !squads; // random teams
  const signedUp = teams ? t._count.players : t._count.participants;
  const unit = squads ? (signedUp === 1 ? "team has" : "teams have") : signedUp === 1 ? "player has" : "players have";
  const state = signupState(t, signedUp);
  // A team invite link (?team=code): join that team.
  const inviteTeam =
    squads && code && INVITE_PATTERN.test(code)
      ? await getDb().participant.findFirst({ where: { tournamentId: id, inviteCode: code }, select: { name: true, members: true } })
      : null;
  const badInvite = squads && code !== undefined && !inviteTeam;
  // Squads: full spots only stop new teams; people can still join a team or be free agents.
  // Full: new sign-ups join the waitlist (squads can also still join teams or be free agents).
  const open = state === "open" || state === "full";

  return (
    <div data-accent={findAccent(t.accent) ? "" : undefined} style={accentStyle(t.accent)}>
    <CenteredPanel
      banner={bannerUrl(t)}
      eyebrow="Sign up for"
      title={t.name}
      description={
        <>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            <Badge tone="outline">{t.game ?? "Any game"}</Badge>
            <Badge tone="outline">{formatLabel(t.format)}</Badge>
            <Badge tone="outline">{squads ? `${t.teamSize}v${t.teamSize} squads` : teams ? `${t.teamSize}v${t.teamSize}, random teams` : "Solo"}</Badge>
          </div>
          <p className="mt-3 text-sm">
            {t.maxEntries !== null ? (
              <>
                <span className="font-semibold text-ink tabular-nums">{Math.min(signedUp, t.maxEntries)}</span> of{" "}
                <span className="tabular-nums">{t.maxEntries}</span> spots taken
              </>
            ) : (
              <>
                <span className="font-semibold text-ink tabular-nums">{signedUp}</span> {unit}{" "}
                signed up
              </>
            )}
            {state === "open" && t.registrationClosesAt && (
              <>
                {" · "}Closes <LocalTime iso={t.registrationClosesAt.toISOString()} className="font-medium text-ink" />
              </>
            )}
          </p>
          {t.entryFee && (
            <p className="mt-3 text-sm">
              <span className="font-semibold text-ink">Entry fee:</span> {t.entryFee}
            </p>
          )}
          {t.prizes.some(Boolean) && (
            <p className="mt-3 inline-flex flex-wrap justify-center gap-x-3 gap-y-1 rounded-xl bg-accent-tint px-3 py-2 text-sm text-accent-tint-ink">
              <span className="font-semibold">Prizes</span>
              {t.prizes.map((prize, i) =>
                prize ? (
                  <span key={i}>
                    <span className="font-medium">{ordinal(i + 1)}</span> {prize}
                  </span>
                ) : null,
              )}
            </p>
          )}
          {t.rules && (
            <p className="mt-2 text-xs">
              <Link href={`/tournaments/${t.id}#rules`} className="font-medium text-accent-ink underline underline-offset-2">
                Read the rules
              </Link>
            </p>
          )}
        </>
      }
    >
      {badInvite ? (
        <div className="text-center">
          <p className="rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted">
            This team invite link doesn&apos;t work any more. The team may have been renamed or removed. Ask your captain for a new link.
          </p>
          <ButtonLink href={`/tournaments/${t.id}/join`} className="mt-6">
            Other ways to sign up
          </ButtonLink>
        </div>
      ) : open ? (
        <JoinForm
          tournamentId={t.id}
          teams={teams}
          squadSize={squads ? t.teamSize : 0}
          full={state === "full"}
          roles={t.teamSize > 1 ? t.roles : []}
          invite={inviteTeam && code ? { code, name: inviteTeam.name, have: inviteTeam.members.length } : undefined}
        />
      ) : (
        <div className="text-center">
          <p className="rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted">
            {SIGNUP_CLOSED_MESSAGES[state]}
          </p>
          <ButtonLink href={`/tournaments/${t.id}`} className="mt-6">
            View tournament
          </ButtonLink>
        </div>
      )}
    </CenteredPanel>
    </div>
  );
}
