import { NextResponse } from "next/server";
import { canView, currentAccount, roleIn } from "@/lib/access";
import { getDb } from "@/lib/db";
import { tournamentVersion } from "@/lib/version";

// Public (same visibility as the page): the page's change fingerprint, polled for live updates.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await tournamentVersion(getDb(), id);
  // Only private tournaments need the (slower) sign-in check.
  const visible = v && (v.visibility !== "PRIVATE" || canView(v, await roleIn({ id, ownerId: v.ownerId }, await currentAccount())));
  if (!v || !visible) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ version: v.version }, { headers: { "Cache-Control": "no-store" } });
}
