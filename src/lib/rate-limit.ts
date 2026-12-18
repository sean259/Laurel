import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

/**
 * Cloudflare Workers rate limiting (the `ratelimits` bindings in wrangler.jsonc). Counts are kept
 * per Cloudflare location and are approximate, which is fine for stopping floods and scripts.
 *   JOIN_LIMITER   public sign-ups, per visitor IP. Generous, so a room of players on one
 *                  Wi-Fi network can still all sign up at once.
 *   WRITE_LIMITER  creating tournaments, per signed-in user.
 * Where no binding exists (tests, a plain `next dev`), requests are always allowed.
 */
type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };
export type LimiterName = "JOIN_LIMITER" | "WRITE_LIMITER";

export async function isRateLimited(name: LimiterName, key: string): Promise<boolean> {
  let limiter: Limiter | undefined;
  try {
    limiter = (getCloudflareContext().env as unknown as Record<string, Limiter | undefined>)[name];
  } catch {
    return false;
  }
  if (!limiter) return false;
  try {
    return !(await limiter.limit({ key })).success;
  } catch {
    return false; // never turn people away because the limiter itself failed
  }
}

/** The visitor's IP, as Cloudflare reports it. */
export const clientIp = (req: Request) =>
  req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

export const tooManyRequests = () =>
  NextResponse.json(
    { error: "Too many requests. Wait a minute and try again." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
