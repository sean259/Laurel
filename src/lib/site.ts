/** Where the site and its link-preview image worker (og-worker/) live. Env vars override for a custom domain. */
export const SITE_URL = process.env.SITE_URL ?? "https://laurel.seanlorico9.workers.dev";
export const OG_URL = process.env.OG_URL ?? "https://laurel-og.seanlorico9.workers.dev";

export const OG_IMAGE = { width: 1200, height: 630 };
