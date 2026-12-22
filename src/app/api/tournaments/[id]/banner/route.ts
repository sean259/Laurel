import { NextResponse } from "next/server";
import { canView, currentAccount, denyUnlessOwner, roleIn } from "@/lib/access";
import { getDb } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** The browser resizes banners to 1500×500 before upload, so they're well under this. */
const MAX_BYTES = 600 * 1024;

/** First bytes of each accepted image type (the declared type alone isn't trusted). */
function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/** The banner image. Public and unlisted ones are cached for good (the URL changes with ?v=). */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const t = await db.tournament.findUnique({ where: { id }, select: { id: true, visibility: true, ownerId: true } });
  if (!t || !canView(t, t.visibility === "PRIVATE" ? await roleIn(t, await currentAccount()) : null)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const banner = await db.tournamentBanner.findUnique({ where: { tournamentId: id } });
  if (!banner) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new Response(new Uint8Array(banner.data), {
    headers: {
      "Content-Type": banner.type,
      "Cache-Control": t.visibility === "PRIVATE" ? "private, max-age=3600" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Owner: upload or replace the banner (the image bytes are the request body). */
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "That image is too big. Try a smaller one." }, { status: 413 });
  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length === 0 || data.length > MAX_BYTES) return NextResponse.json({ error: "That image is too big. Try a smaller one." }, { status: 413 });
  const type = sniff(data);
  if (!type) return NextResponse.json({ error: "Upload a JPEG, PNG or WebP image." }, { status: 415 });
  const db = getDb();
  await db.$transaction([
    db.tournamentBanner.upsert({ where: { tournamentId: id }, create: { tournamentId: id, data, type }, update: { data, type } }),
    db.tournament.update({ where: { id }, data: { bannerAt: new Date() } }),
  ]);
  return NextResponse.json({ ok: true });
}

/** Owner: remove the banner. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await denyUnlessOwner({ tournamentId: id });
  if (denied) return denied;
  const db = getDb();
  await db.$transaction([
    db.tournamentBanner.deleteMany({ where: { tournamentId: id } }),
    db.tournament.update({ where: { id }, data: { bannerAt: null } }),
  ]);
  return NextResponse.json({ ok: true });
}
