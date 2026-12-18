// Email screenshots in German (outreach to Val Gardena / Alta Badia, Dec 2026): team editor on
// the men's page filtered on downhill, races with Val Gardena open, standings. Logged in with
// the demo account; nothing is saved. Writes email-screenshots/NN-name.png and email-3.jpg.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'https://fantavalanga.com';
const EMAIL = process.env.DEMO_EMAIL;
const PASSWORD = process.env.DEMO_PASSWORD;
if (!EMAIL || !PASSWORD) throw new Error('DEMO_EMAIL and DEMO_PASSWORD are required');
console.log(`::add-mask::${EMAIL}`);
console.log(`::add-mask::${PASSWORD}`);

const OUT = 'email-screenshots';
const VIEW = { width: 440, height: 956 };
const DSF = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForFunction(() => !document.querySelector('[role="progressbar"]'), null, { timeout: 15000 }).catch(() => {});
  await sleep(2000);
}

async function dismissOverlays(page) {
  for (let i = 0; i < 12; i++) {
    let hit = false;
    for (const t of ['Salta', 'Überspringen', 'Fine', 'Fertig']) {
      const b = page.getByText(t, { exact: true }).first();
      if (await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); hit = true; break; }
    }
    if (!hit) break;
    await sleep(800);
  }
}

async function go(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  await dismissOverlays(page);
  await settle(page);
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${name}.png ${new URL(page.url()).pathname}`);
}

async function clickText(page, texts) {
  for (const t of texts) {
    const el = page.getByText(t, { exact: true }).first();
    if (await el.isVisible().catch(() => false)) { await el.click().catch(() => {}); await settle(page); return t; }
  }
  console.log(`not found: ${texts.join(' / ')}`);
  return null;
}


// Screenshot-only data, never saved: a nicer team (top Val Gardena downhillers) and a league
// with a full podium. Writes are blocked.
const MEN = [1, 7, 9]; // Odermatt, von Allmen, Paris
const WOMEN = [190, 196, 203]; // Delago, Zenere, Brunner
const PRICE = { 1: 35, 7: 19, 9: 18, 190: 10, 196: 8, 203: 8 };
const TEAM_NAME = 'Saslong Adler';
let LEAGUE_NAME = 'Liga Gröden';
let myTeamId = 0;
async function mockData(ctx) {
  for (const w of ['save_lineup', 'create_team', 'update_league', 'leave_league', 'join_league', 'create_league', 'send_feedback']) {
    await ctx.route(`**/rest/v1/rpc/${w}*`, (r) => r.abort());
  }
  await ctx.route('**/rest/v1/rpc/my_team_state*', async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    if (j && j.team) {
      myTeamId = j.team.id;
      j.team.name = TEAM_NAME;
      j.lineup = [...WOMEN, ...MEN].map((id) => ({ athlete_id: id, purchase_price: PRICE[id] }));
      j.captain_id = 1;
      j.vice_id = 9;
      j.editable = true;
      j.unlock_at = null;
      j.previous_lineup = null;
    }
    await route.fulfill({ response: res, json: j });
  });
  await ctx.route('**/rest/v1/rpc/my_leagues*', async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    const out = Array.isArray(j) ? j.slice(0, 1).map((l) => ({ ...l, name: LEAGUE_NAME, members: 7, my_rank: 2, foto_url: null })) : j;
    await route.fulfill({ response: res, json: out });
  });
  await ctx.route('**/rest/v1/rpc/league_standings*', async (route) => {
    const res = await route.fetch();
    const rows = [
      ['Ciampinoi Flitzer', 412, 3], [TEAM_NAME, 398, 2], ['Sella Ronda Express', 371, 1],
      ['Seceda Sprinter', 344, 1], ['Die Dolomiten-Füchse', 320, 0], ['Gherdëina Gang', 297, 0], ['Raschötz Racer', 268, 0],
    ].map(([n, p, w], i) => ({
      rank: i + 1, team_id: n === TEAM_NAME ? myTeamId : 990001 + i, team_name: n, points: p, rounds_won: w, last_round_points: 40 - i * 4,
    }));
    await route.fulfill({ response: res, json: rows });
  });
}

const LANGS = {
  de: { locale: 'de-DE', withPassword: 'Hast du ein Passwort? Mit E-Mail und Passwort einloggen', email: 'name@beispiel.de', loginBtn: 'Einloggen',
    edit: 'Team bearbeiten', next: 'Weiter', dh: 'Abfahrt', men: 'Männer',
    c1: 'Stell dein Team zusammen', c2: 'Alle Weltcup-Rennen', c3: 'Fordere deine Freunde heraus' },
  it: { locale: 'it-IT', withPassword: 'Hai una password? Entra con email e password', email: 'nome@esempio.it', loginBtn: 'Entra',
    edit: 'Modifica la squadra', next: 'Avanti', dh: 'Discesa', men: 'Uomini',
    c1: 'Crea la tua squadra', c2: 'Tutte le gare di Coppa', c3: 'Sfida i tuoi amici' },
};
async function run(browser, lang) {
  const L = LANGS[lang];
  LEAGUE_NAME = lang === 'it' ? 'Lega Val Gardena' : 'Liga Gröden';
  const ctx = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: DSF, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    locale: L.locale, timezoneId: 'Europe/Rome',
  });
  await mockData(ctx);
  const page = await ctx.newPage();
  await go(page, '/login');
  await page.evaluate((lang) => localStorage.setItem('skigame.language', lang), lang);
  await go(page, '/login');
  await clickText(page, [L.withPassword]);
  await page.getByPlaceholder(L.email).fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.getByText(L.loginBtn, { exact: true }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await settle(page);
  await dismissOverlays(page);

  // 1. Team editor, men's page, downhill filter (top Val Gardena racers). Nothing is saved.
  await go(page, '/');
  await shot(page, lang + '-00-team');
  await clickText(page, [L.edit]);
  await clickText(page, [L.next]);
  await shot(page, lang + '-01a-herren');
  await clickText(page, [L.dh]);
  await shot(page, lang + '-01-team-abfahrt');
  await page.mouse.wheel(0, 500);
  await sleep(1200);
  await shot(page, lang + '-01b-team-abfahrt-scroll');

  // 1c. Public price list: men, downhill (Odermatt, von Allmen, Paris...).
  await go(page, '/prices');
  await clickText(page, [L.men]);
  await clickText(page, [L.dh]);
  await shot(page, lang + '-01c-preise-abfahrt');

  // 2. Races with the Val Gardena weekend open.
  await go(page, '/races');
  await shot(page, lang + '-02a-rennen');
  await clickText(page, ['Val Gardena', 'Gröden', 'Val Gardena/Gröden']);
  await shot(page, lang + '-02-rennen-groeden');

  // 3. Standings.
  await go(page, '/standings');
  await shot(page, lang + '-03-ranglisten');
  await ctx.close();

  // Combined image for the email: three phones with German captions.
  const W = 1800, H = 1360;
  const pc = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p = await pc.newPage();
  const cols = [
    ['01-team-abfahrt', L.c1],
    ['02-rennen-groeden', L.c2],
    ['03-ranglisten', L.c3],
  ];
  const imgW = 500, imgH = Math.round((imgW * VIEW.height) / VIEW.width);
  const html = cols.map(([n, c]) => {
    const d = readFileSync(`${OUT}/${lang}-${n}.png`).toString('base64');
    return `<div style="width:${imgW}px;display:flex;flex-direction:column;align-items:center"><div style="color:#fff;font-weight:800;font-size:44px;line-height:1.15;text-align:center;height:110px;display:flex;align-items:center">${c}</div><img src="data:image/png;base64,${d}" style="width:${imgW}px;height:${imgH}px;border-radius:28px;box-shadow:0 12px 36px rgba(0,0,0,.5)"></div>`;
  }).join('');
  await p.setContent(`<html><body style="margin:0;width:${W}px;height:${H}px;background:#0E2240;display:flex;justify-content:center;gap:70px;padding-top:40px;box-sizing:border-box;font-family:'Helvetica Neue',Arial,'Liberation Sans',sans-serif">${html}</body></html>`);
  await sleep(800);
  await p.screenshot({ path: `${OUT}/email-3-${lang}.jpg`, type: 'jpeg', quality: 88 });
  console.log('email-3.jpg');
  await pc.close();
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const lang of ['it', 'de']) await run(browser, lang);
} finally {
  await browser.close();
}
