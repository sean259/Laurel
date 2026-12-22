/** The banner image URL for a tournament (versioned so browsers can cache it for good), or null. */
export const bannerUrl = (t: { id: string; bannerAt: Date | null }) =>
  t.bannerAt ? `/api/tournaments/${t.id}/banner?v=${t.bannerAt.getTime()}` : null;
