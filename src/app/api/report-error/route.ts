import { NextResponse } from "next/server";
import { z } from "zod";
import { sendAlert } from "@/lib/alerts";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

const schema = z.object({
  message: z.string().max(500),
  digest: z.string().max(100).optional(),
  path: z.string().max(300),
});

/** A page crashed in someone's browser (the error screen was shown): pass it on as an alert. */
export async function POST(req: Request) {
  if (await isRateLimited("JOIN_LIMITER", `err:${clientIp(req)}`)) return new NextResponse(null, { status: 204 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 204 });
  const { message, digest, path } = parsed.data;
  await sendAlert({ title: `Page crashed in a browser: ${message.slice(0, 200)}`, path: path.split("?")[0], detail: digest ? `digest ${digest}` : undefined });
  return new NextResponse(null, { status: 204 });
}
