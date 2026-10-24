// Measures athlete popularity as Wikipedia page views (en, de, it, fr) over the
// last 60 days and writes supabase/seed-data/popularity.csv.
// Used to show the most popular athletes first. Run with: npm run seed:popularity
import { readFileSync, writeFileSync } from 'node:fs';

// The MediaWiki API returns up to 60 days of views for 50 pages per request,
// which keeps us far below the Wikimedia rate limits.
const DAYS = 60;
const BATCH_SIZE = 50;
// Skier, sciatore, skieur, Skirennläufer…
const SKI_DESCRIPTION = /sk[iy]|sci/i;
const WIKIS = ['en', 'de', 'it', 'fr'];
const HEADERS = { 'User-Agent': 'skigame-dev/0.1 (fantasy ski game; contact via GitHub LucaGhirardello)' };
const DATA_DIR = new URL('../supabase/seed-data/', import.meta.url);
const REQUEST_DELAY_MS = 300;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One request at a time with a pause, backing off when the API asks us to slow down.
async function getJson(url, headers = {}) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sleep(REQUEST_DELAY_MS);
    const res = await fetch(url, { headers: { ...HEADERS, ...headers } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    const retryAfter = Number(res.headers.get('retry-after'));
    const wait = retryAfter > 0 ? retryAfter * 1000 : 2000 * 2 ** attempt;
    console.log(`  HTTP ${res.status}, waiting ${Math.round(wait / 1000)} s…`);
    await sleep(wait);
  }
  throw new Error(`Request failed: ${url}`);
}

// Accents, case and punctuation ignored, so "Loïc Meillard" matches "Loic Meillard".
const normalize = (name) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

/** All alpine skiers born since 1980 with their Wikipedia titles, in a single query. */
async function loadSkiers() {
  const query = `
    SELECT ?item ?label ?enT ?deT ?itT ?frT WHERE {
      ?item wdt:P106 wd:Q4144610 ; wdt:P569 ?born .
      FILTER(YEAR(?born) >= 1980)
      ?item rdfs:label ?label . FILTER(LANG(?label) = "en")
      ${WIKIS.map(
        (w) => `OPTIONAL { ?${w} schema:about ?item ; schema:isPartOf <https://${w}.wikipedia.org/> ; schema:name ?${w}T }`,
      ).join('\n      ')}
    }`;
  const data = await getJson(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
    Accept: 'application/sparql-results+json',
  });
  const skiers = new Map();
  for (const row of data.results.bindings) {
    const titles = Object.fromEntries(WIKIS.filter((w) => row[`${w}T`]).map((w) => [w, row[`${w}T`].value]));
    const key = normalize(row.label.value);
    // On name clashes keep the skier with more Wikipedia articles.
    if (!skiers.has(key) || Object.keys(titles).length > Object.keys(skiers.get(key).titles).length) {
      skiers.set(key, { itemId: row.item.value.split('/').pop(), titles });
    }
  }
  return skiers;
}

/** Page views per requested title on one wiki, following redirects. */
async function pageViewsOnWiki(wiki, titles) {
  const result = new Map();
  for (let i = 0; i < titles.length; i += BATCH_SIZE) {
    const batch = titles.slice(i, i + BATCH_SIZE);
    const base =
      `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=pageviews|description&pvipdays=${DAYS}` +
      `&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(batch.join('|'))}`;
    // The API fills in page views a few pages at a time: keep following
    // "continue" until every page in the batch has its numbers.
    const views = new Map();
    const notSkiers = new Set();
    let normalized = [];
    let redirects = [];
    let cont = {};
    do {
      const data = await getJson(base + Object.entries(cont).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join(''));
      const query = data?.query ?? {};
      normalized = query.normalized ?? normalized;
      redirects = query.redirects ?? redirects;
      for (const p of query.pages ?? []) {
        // A "First Last" page can belong to someone else with the same name:
        // skip pages whose description is not about skiing.
        if (p.description && !SKI_DESCRIPTION.test(p.description)) notSkiers.add(p.title);
        if (!p.pageviews) continue;
        const sum = Object.values(p.pageviews).reduce((s, v) => s + (v ?? 0), 0);
        views.set(p.title, (views.get(p.title) ?? 0) + sum);
      }
      cont = data?.continue ?? null;
    } while (cont);
    const follow = (title, steps) => steps.find((s) => s.from === title)?.to ?? title;
    for (const title of batch) {
      const final = follow(follow(title, normalized), redirects);
      result.set(title, notSkiers.has(final) ? 0 : (views.get(final) ?? 0));
    }
    console.log(`${wiki}: ${Math.min(i + BATCH_SIZE, titles.length)}/${titles.length}`);
  }
  return result;
}

function readNames(file) {
  const [header, ...lines] = readFileSync(new URL(file, DATA_DIR), 'utf8').trim().split(/\r?\n/);
  const keys = header.split(',');
  return lines.map((line) => {
    const v = line.split(',');
    return { first_name: v[keys.indexOf('first_name')], last_name: v[keys.indexOf('last_name')] };
  });
}

console.log('Loading alpine skiers from Wikidata…');
const skiers = await loadSkiers();
console.log(`${skiers.size} skiers found.`);

// Wikidata titles when we know them; otherwise try the plain "First Last" page.
const athletes = [...readNames('athletes.csv'), ...readNames('exceptions.csv')].map((a) => {
  const name = `${a.first_name} ${a.last_name}`;
  const skier = skiers.get(normalize(name));
  return {
    ...a,
    itemId: skier?.itemId ?? '',
    titles: Object.fromEntries(WIKIS.map((w) => [w, skier?.titles[w] ?? name])),
  };
});

const viewsByWiki = {};
for (const wiki of WIKIS) {
  viewsByWiki[wiki] = await pageViewsOnWiki(wiki, [...new Set(athletes.map((a) => a.titles[wiki]))]);
}

const rows = athletes.map((a) => ({
  ...a,
  views: WIKIS.reduce((sum, w) => sum + (viewsByWiki[w].get(a.titles[w]) ?? 0), 0),
}));

rows.sort((a, b) => b.views - a.views);
writeFileSync(
  new URL('popularity.csv', DATA_DIR),
  ['first_name,last_name,wikidata_id,views', ...rows.map((r) => `${r.first_name},${r.last_name},${r.itemId},${r.views}`)].join('\n') +
    '\n',
);
const missing = rows.filter((r) => r.views === 0);
console.log(`\nDone: popularity.csv written. Athletes without page views: ${missing.length}`);
for (const m of missing) console.log(`  ${m.first_name} ${m.last_name}`);
