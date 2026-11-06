// Athlete photos from Wikimedia Commons, found through Wikidata (decided by Luca,
// 06/11/2026): the item with the athlete's FIS competitor ID (P2772) and its
// image (P18). No photos from FIS or anywhere else. Pure helpers, tested.

export const PHOTO_BUCKET = 'athlete-photos';
/** Side of the square photo we store, in pixels. */
export const PHOTO_SIZE = 256;
/** Commons thumbnail width we download (a standard thumbnail step). */
export const THUMB_WIDTH = 330;
export const USER_AGENT = 'FantaValangaBot/1.0 (https://fantavalanga.expo.app; athlete photos from Wikimedia Commons)';

export interface SparqlBinding {
  fis: { value: string };
  image: { value: string };
}

/** Commons file name from a Wikidata image value ("…/Special:FilePath/Hirscher-001.jpg"). */
export function fileNameFromImage(value: string): string {
  const last = value.split('/Special:FilePath/').pop() ?? value;
  return decodeURIComponent(last).replace(/_/g, ' ');
}

/** FIS competitor ID → Commons file name; with several images, the first by name (stable). */
export function imagesByCompetitor(bindings: SparqlBinding[]): Map<string, string> {
  const result = new Map<string, string>();
  for (const b of bindings) {
    const file = fileNameFromImage(b.image.value);
    const current = result.get(b.fis.value);
    if (current === undefined || file < current) result.set(b.fis.value, file);
  }
  return result;
}

/** SPARQL query for the images of these FIS competitor IDs. */
export function sparqlFor(competitorIds: string[]): string {
  const values = competitorIds.map((id) => `"${id.replace(/\D/g, '')}"`).join(' ');
  return `SELECT ?fis ?image WHERE { VALUES ?fis { ${values} } ?item wdt:P2772 ?fis . ?item wdt:P18 ?image . }`;
}

/** Text of a Commons metadata field, without HTML tags and extra spaces. */
export function stripHtml(html: string | undefined): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CommonsImageInfo {
  title: string;
  imageinfo?: {
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    extmetadata?: Record<string, { value?: string } | undefined>;
  }[];
}

export interface PhotoCredits {
  file: string;
  thumbUrl: string;
  pageUrl: string;
  author: string;
  license: string;
  licenseUrl: string | null;
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Credits and thumbnail of a Commons file, or null when it cannot be used. */
export function creditsFromInfo(page: CommonsImageInfo): PhotoCredits | null {
  const info = page.imageinfo?.[0];
  if (!info?.thumburl || !info.descriptionurl) return null;
  if (info.mime && !IMAGE_TYPES.includes(info.mime)) return null;
  const meta = info.extmetadata ?? {};
  const license = stripHtml(meta.LicenseShortName?.value) || stripHtml(meta.UsageTerms?.value);
  if (!license) return null; // no license stated: do not use it
  return {
    file: page.title.replace(/^File:/, ''),
    thumbUrl: info.thumburl,
    pageUrl: info.descriptionurl,
    author: stripHtml(meta.Artist?.value) || stripHtml(meta.Credit?.value) || 'Autore sconosciuto',
    license,
    licenseUrl: meta.LicenseUrl?.value ? stripHtml(meta.LicenseUrl.value) : null,
  };
}

/**
 * Square crop of a photo: the full width (or height) and, for portraits, a bit
 * above the middle, where faces usually are.
 */
export function squareCrop(width: number, height: number): { left: number; top: number; size: number } {
  const size = Math.min(width, height);
  const left = Math.round((width - size) / 2);
  const top = height > width ? Math.round((height - size) * 0.2) : 0;
  return { left, top, size };
}

/** Commons file name typed or pasted by the admin: a file page URL or "File:…" or the bare name. */
export function fileNameFromInput(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const isUrl = /^https?:\/\//i.test(t);
  // Only Wikimedia addresses: no photos from other sites.
  if (isUrl && !/^https?:\/\/[^/]*(wikimedia|wikipedia)\.org\//i.test(t)) return null;
  const fromUrl = t.match(/(?:\/wiki\/|Special:FilePath\/)(?:File:)?([^?#]+)/i);
  const raw = fromUrl ? fromUrl[1] : isUrl ? (t.split(/[?#]/)[0].split('/').pop() ?? '') : t.replace(/^File:/i, '');
  const name = decodeURIComponent(raw).replace(/_/g, ' ').trim();
  return /\.(jpe?g|png|webp)$/i.test(name) ? name : null;
}
