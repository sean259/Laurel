/**
 * laurel-og: draws the link-preview images (Open Graph) for Laurel.
 *   GET /site.png        the general Laurel card
 *   GET /t/<id>.png      a tournament's card (private or missing ones get the general card)
 *
 * It lives apart from the main site because the image engines (Satori + resvg, ~0.7 MiB
 * compressed) would push the main Worker close to the free plan's 3 MiB limit. Tournament data
 * comes from the main site's /api/tournaments/<id>/card over a service binding (APP).
 * Deployed by `npm run deploy` together with the site.
 */
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import satori, { init as initSatori } from "satori/standalone";
import yogaWasm from "satori/yoga.wasm";
import type { ReactNode } from "react";
import type { TournamentCard } from "../../src/lib/card";
import { SIZE, SiteCard, TournamentImage, ogFonts } from "./cards";

// APP_ORIGIN is for local testing only (wrangler dev --var APP_ORIGIN:http://localhost:3000).
type Env = { APP: { fetch: (input: string) => Promise<Response> }; APP_ORIGIN?: string };
type Ctx = { waitUntil(promise: Promise<unknown>): void };
type EdgeCache = { match(req: Request): Promise<Response | undefined>; put(req: Request, res: Response): Promise<void> };

let engines: Promise<unknown> | null = null;
const ready = () => (engines ??= Promise.all([initWasm(resvgWasm), initSatori(yogaWasm)]));

async function png(element: ReactNode, maxAge: number) {
  const [fonts] = await Promise.all([ogFonts(), ready()]);
  if (!fonts) return new Response("Fonts unavailable", { status: 503, headers: { "Retry-After": "60" } });
  const svg = await satori(element, { ...SIZE, fonts });
  const image = new Resvg(svg, { fitTo: { mode: "width", value: SIZE.width } }).render().asPng();
  return new Response(image as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": "image/png", "Cache-Control": `public, max-age=${maxAge}` },
  });
}

async function draw(url: URL, env: Env) {
  if (url.pathname === "/site.png") return png(<SiteCard />, 86400);
  const id = url.pathname.match(/^\/t\/([A-Za-z0-9_-]{1,64})\.png$/)?.[1];
  if (!id) return new Response("Not found", { status: 404 });
  const path = `/api/tournaments/${id}/card`;
  const res = env.APP_ORIGIN ? await fetch(env.APP_ORIGIN + path) : await env.APP.fetch(`https://laurel${path}`);
  if (res.status === 404) return png(<SiteCard />, 3600);
  if (!res.ok) return new Response("Could not load tournament", { status: 502 });
  const card = (await res.json()) as TournamentCard;
  // Page links carry ?v=<state>, so a new result gets a new URL; the image itself can be cached.
  return png(<TournamentImage t={card} />, 600);
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const url = new URL(req.url);
    const cache = (caches as unknown as { default: EdgeCache }).default;
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const res = await draw(url, env);
      if (res.ok) ctx.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch (e) {
      console.error(e);
      return new Response("Could not draw image", { status: 500 });
    }
  },
};
