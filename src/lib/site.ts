/** Where the site lives. SITE_URL overrides it for a custom domain. */
export const SITE_URL = process.env.SITE_URL ?? "https://laurel.seanlorico9.workers.dev";

/**
 * The link-preview picture (public/og.png), the same for every page. Drawing one per tournament
 * needs far more CPU than Cloudflare's free plan allows per request; the tournament's details go in
 * the preview's title and description instead.
 */
export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Laurel: free tournament brackets for any game or sport",
};
