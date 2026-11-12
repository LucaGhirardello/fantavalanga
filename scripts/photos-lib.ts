// Network and image steps of the athlete photo import (Node only: uses sharp).

import sharp from 'sharp';

import {
  creditsFromInfo,
  imagesByCompetitor,
  PHOTO_SIZE,
  sparqlFor,
  squareCrop,
  THUMB_WIDTH,
  USER_AGENT,
  type CommonsImageInfo,
  type PhotoCredits,
  type SparqlBinding,
} from '@/photos/commons';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET with our User-Agent (Wikimedia policy), retrying on 429/5xx with a growing pause. */
export async function politeFetch(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { ...init, headers: { 'User-Agent': USER_AGENT, ...(init.headers ?? {}) } });
    if (response.ok || attempt >= 4 || (response.status !== 429 && response.status < 500)) return response;
    const wait = Number(response.headers.get('retry-after')) * 1000 || 2000 * 2 ** attempt;
    await sleep(Math.min(wait, 30_000));
  }
}

/** FIS competitor ID → Commons file name, from Wikidata (P2772 → P18). */
export async function wikidataImages(competitorIds: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  for (let i = 0; i < competitorIds.length; i += 200) {
    const query = sparqlFor(competitorIds.slice(i, i + 200));
    const response = await politeFetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/sparql-results+json' },
    });
    if (!response.ok) throw new Error(`Wikidata: HTTP ${response.status}`);
    const json = (await response.json()) as { results: { bindings: SparqlBinding[] } };
    for (const [id, file] of imagesByCompetitor(json.results.bindings)) result.set(id, file);
  }
  return result;
}

/** FIS competitor ID → height in centimetres, from Wikidata (P2772 → P2048). */
export async function wikidataHeights(competitorIds: string[]): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  for (let i = 0; i < competitorIds.length; i += 200) {
    const values = competitorIds.slice(i, i + 200).map((id) => `"${id}"`).join(' ');
    // Normalised value: always in metres, whatever unit was entered.
    const query = `SELECT ?fis ?m WHERE { VALUES ?fis { ${values} } ?item wdt:P2772 ?fis . ?item p:P2048/psn:P2048/wikibase:quantityAmount ?m . }`;
    const response = await politeFetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/sparql-results+json' },
    });
    if (!response.ok) throw new Error(`Wikidata: HTTP ${response.status}`);
    const json = (await response.json()) as { results: { bindings: { fis: { value: string }; m: { value: string } }[] } };
    for (const b of json.results.bindings) {
      const cm = Math.round(Number(b.m.value) * 100);
      if (cm >= 120 && cm <= 230 && !result.has(b.fis.value)) result.set(b.fis.value, cm);
    }
  }
  return result;
}

/** Credits and thumbnail URL of Commons files (50 per request). */
export async function commonsCredits(files: string[]): Promise<Map<string, PhotoCredits>> {
  const result = new Map<string, PhotoCredits>();
  for (let i = 0; i < files.length; i += 50) {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime',
      iiurlwidth: String(THUMB_WIDTH),
      iiextmetadatafilter: 'Artist|Credit|LicenseShortName|UsageTerms|LicenseUrl',
      titles: files.slice(i, i + 50).map((f) => `File:${f}`).join('|'),
    });
    const response = await politeFetch(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (!response.ok) throw new Error(`Commons: HTTP ${response.status}`);
    const json = (await response.json()) as {
      query?: { pages?: CommonsImageInfo[]; normalized?: { from: string; to: string }[] };
    };
    const normalized = new Map((json.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const page of json.query?.pages ?? []) {
      const credits = creditsFromInfo(page);
      if (!credits) continue;
      // Key by the name we asked for (Commons may normalize it, e.g. "_" → " ").
      const asked = (normalized.get(page.title) ?? page.title).replace(/^File:/, '');
      result.set(asked, credits);
      result.set(credits.file, credits);
    }
  }
  return result;
}

/** Downloads the thumbnail and returns the square JPEG we store. */
export async function squarePhoto(thumbUrl: string): Promise<Buffer> {
  const response = await politeFetch(thumbUrl);
  if (!response.ok) throw new Error(`thumbnail: HTTP ${response.status}`);
  const input = Buffer.from(await response.arrayBuffer());
  const image = sharp(input).rotate(); // apply EXIF orientation
  const { width = 0, height = 0 } = await image.metadata();
  const crop = squareCrop(width, height);
  return image
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(PHOTO_SIZE, PHOTO_SIZE)
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

export { sleep };
