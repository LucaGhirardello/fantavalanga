// Automatic Instagram publishing of the social kits (Luca, 25/12/2026: he does not want to
// post by hand). Pure: scripts/social-publish.ts reads the kit folders and the database,
// asks this module which kits to post now and with which caption, and calls Instagram.

const HOUR = 3_600_000;

/** A round preview is posted from this many hours before the lineup lock (the evening before). */
export const PREVIEW_POST_HOURS = 36;
/** A results kit is posted only within this many hours of being made: an old one is stale. */
export const RESULTS_POST_HOURS = 30;

export type KitFolder = {
  /** Folder name, e.g. 2026-12-28-anteprima-giornata-8 or 2026-12-23-risultati. */
  id: string;
  /** When the kit was made (from the git history of its folder). */
  madeAt: Date;
  /** Already posted (the folder has pubblicato.json). */
  published: boolean;
};

/** The round number of a preview folder, or null for a results folder. */
export function previewRound(id: string): number | null {
  const m = /-anteprima-giornata-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** Kits to post now, oldest first. lockAt: lineup lock (ISO) of each round number. */
export function kitsToPost(now: Date, kits: KitFolder[], lockAt: Map<number, string | null>): string[] {
  const t = now.getTime();
  return kits
    .filter((k) => {
      if (k.published) return false;
      const round = previewRound(k.id);
      if (round !== null) {
        const lock = lockAt.get(round);
        if (!lock) return false;
        const l = Date.parse(lock);
        return t >= l - PREVIEW_POST_HOURS * HOUR && t < l;
      }
      const day = /^(\d{4}-\d{2}-\d{2})-risultati$/.exec(k.id)?.[1];
      if (!day) return false;
      // Fresh twice over: made recently, and about a race day no older than yesterday.
      return t - k.madeAt.getTime() <= RESULTS_POST_HOURS * HOUR && t - Date.parse(`${day}T00:00:00Z`) <= 48 * HOUR;
    })
    .sort((a, b) => a.madeAt.getTime() - b.madeAt.getTime())
    .map((k) => k.id);
}

/** The Instagram caption of a kit: the code block under "## Instagram" in testi.md. */
export function instagramCaption(md: string): string | null {
  const m = /^## Instagram\s*\n+```[^\n]*\n([\s\S]*?)\n```/m.exec(md);
  const text = m?.[1].trim();
  // Instagram allows 2,200 characters and 30 hashtags.
  if (!text || text.length > 2200 || (text.match(/#/g) ?? []).length > 30) return null;
  return text;
}

/** The id of an account in Meta's answer to /me/assigned_instagram_accounts, or null. */
export function instagramAccountId(data: unknown, username: string): string | null {
  if (!Array.isArray(data)) return null;
  const found = (data as { id?: unknown; username?: unknown }[]).find((a) => a?.username === username);
  return typeof found?.id === 'string' ? found.id : null;
}
