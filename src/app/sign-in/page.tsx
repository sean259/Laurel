import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/server";
import { SignInForm } from "@/components/organisms/SignInForm";
import { CenteredPanel } from "@/components/templates/CenteredPanel";

export const dynamic = "force-dynamic";

// Only allow local paths so the sign-in page can't be used to bounce people to other sites.
const safeNext = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);

  return (
    <CenteredPanel title="Sign in to Laurel" description={<p>No password needed. We&apos;ll email you a code.</p>}>
      <SignInForm next={next} />
      {/* Without scripts (blocked by an extension, say) the form can't send anything, so say so. */}
      <noscript>
        <p className="mt-4 rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted">
          Signing in needs JavaScript. Turn it on for this site, or allow it in your blocker, then reload the page.
        </p>
      </noscript>
    </CenteredPanel>
  );
}
