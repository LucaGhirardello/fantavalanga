// Polite HTTP client for www.fis-ski.com: one request per second, a few retries.

const BASE = 'https://www.fis-ski.com/DB';
const USER_AGENT = 'skigame-sync/0.1 (fantasy ski game; contact via GitHub LucaGhirardello)';
const DELAY_MS = 1000;
/** A request FIS does not answer within this time is given up and retried. */
const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;

/**
 * FIS is down or not answering (5xx, 429, network error, timeout) even after the
 * retries: a problem on their side, which usually passes on its own within minutes.
 */
export class FisUnavailableError extends Error {
  override name = 'FisUnavailableError';
}

let lastRequest = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Errors fetch gives when the request times out or the network fails ("fetch failed").
const TRANSIENT = new Set(['TimeoutError', 'AbortError', 'TypeError']);

async function get(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const wait = lastRequest + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    let failure: string;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return await res.text();
      // A 4xx (other than 429) means a wrong address: retrying does not help.
      if (res.status < 500 && res.status !== 429) throw new Error(`FIS ${res.status} for ${url}`);
      failure = `FIS ${res.status} for ${url}`;
    } catch (error) {
      if (!(error instanceof Error) || !TRANSIENT.has(error.name)) throw error;
      failure = error.name === 'TypeError' ? `FIS unreachable for ${url}` : `FIS no answer in ${TIMEOUT_MS / 1000}s for ${url}`;
    }
    if (attempt >= ATTEMPTS) throw new FisUnavailableError(failure);
    await sleep(5000 * attempt);
  }
}

/** Season calendar; category WC = World Cup, WSC = World Championships. */
export const fetchCalendar = (seasonCode: number, category: 'WC' | 'WSC') =>
  get(
    `${BASE}/alpine-skiing/calendar-results.html?eventselection=&place=&sectorcode=AL&seasoncode=${seasonCode}` +
      `&categorycode=${category}&disciplinecode=&gendercode=&racedate=&racecodex=&nationcode=` +
      `&seasonmonth=X-${seasonCode}&saveselection=-1&seasonselection=`,
  );

export const fetchEvent = (eventId: string, seasonCode: number) =>
  get(`${BASE}/general/event-details.html?sectorcode=AL&eventid=${eventId}&seasoncode=${seasonCode}`);

/** Start list before the race, results after it. */
export const fetchRace = (raceId: string) => get(`${BASE}/general/results.html?sectorcode=AL&raceid=${raceId}`);

/**
 * An athlete's World Cup points per season. The cup must be asked for explicitly:
 * by default FIS shows the athlete's main cup (e.g. the Far East Cup).
 */
export const fetchCupPoints = (competitorId: string) =>
  get(`${BASE}/general/athlete-biography.html?sectorcode=al&competitorid=${competitorId}&type=cups&cupcode=WC`);

/** The athlete page: birth date, equipment (SPEC 5b, A2). */
export const fetchBiography = (competitorId: string) =>
  get(`${BASE}/general/athlete-biography.html?sectorcode=al&competitorid=${competitorId}`);

/** Individual podiums by season in one category (WC, WSC = World Championships, OWG = Olympics). */
export const fetchPodiums = (competitorId: string, category: 'WC' | 'WSC' | 'OWG') =>
  get(`${BASE}/general/athlete-biography.html?sectorcode=al&competitorid=${competitorId}&type=podiums&categorycode=${category}`);

/** World Cup standings of one gender: overall and every discipline on one page. */
export const fetchCupStandings = (seasonCode: number, gender: 'M' | 'F') =>
  get(
    `${BASE}/alpine-skiing/cup-standings.html?sectorcode=AL&seasoncode=${seasonCode}&cupcode=WC&disciplinecode=ALL` +
      `&gendercode=${gender === 'F' ? 'W' : 'M'}&nationcode=`,
  );
