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

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: DSF, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    locale: 'de-DE', timezoneId: 'Europe/Rome',
  });
  const page = await ctx.newPage();
  await go(page, '/login');
  await page.evaluate(() => localStorage.setItem('skigame.language', 'de'));
  await go(page, '/login');
  await clickText(page, ['Hast du ein Passwort? Mit E-Mail und Passwort einloggen']);
  await page.getByPlaceholder('name@beispiel.de').fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.getByText('Einloggen', { exact: true }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await settle(page);
  await dismissOverlays(page);

  // 1. Team editor, men's page, downhill filter (top Val Gardena racers). Nothing is saved.
  await go(page, '/');
  await shot(page, '00-team');
  await clickText(page, ['Team bearbeiten']);
  await clickText(page, ['Weiter']);
  await shot(page, '01a-herren');
  await clickText(page, ['Abfahrt']);
  await shot(page, '01-team-abfahrt');
  await page.mouse.wheel(0, 500);
  await sleep(1200);
  await shot(page, '01b-team-abfahrt-scroll');

  // 1c. Public price list: men, downhill (Odermatt, von Allmen, Paris...).
  await go(page, '/prices');
  await clickText(page, ['Männer']);
  await clickText(page, ['Abfahrt']);
  await shot(page, '01c-preise-abfahrt');

  // 2. Races with the Val Gardena weekend open.
  await go(page, '/races');
  await shot(page, '02a-rennen');
  await clickText(page, ['Val Gardena', 'Gröden', 'Val Gardena/Gröden']);
  await shot(page, '02-rennen-groeden');

  // 3. Standings.
  await go(page, '/standings');
  await shot(page, '03-ranglisten');
  await ctx.close();

  // Combined image for the email: three phones with German captions.
  const W = 1800, H = 1360;
  const pc = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p = await pc.newPage();
  const cols = [
    ['01c-preise-abfahrt', 'Stell dein Team zusammen'],
    ['02-rennen-groeden', 'Alle Weltcup-Rennen'],
    ['03-ranglisten', 'Fordere deine Freunde heraus'],
  ];
  const imgW = 500, imgH = Math.round((imgW * VIEW.height) / VIEW.width);
  const html = cols.map(([n, c]) => {
    const d = readFileSync(`${OUT}/${n}.png`).toString('base64');
    return `<div style="width:${imgW}px;display:flex;flex-direction:column;align-items:center"><div style="color:#fff;font-weight:800;font-size:44px;line-height:1.15;text-align:center;height:110px;display:flex;align-items:center">${c}</div><img src="data:image/png;base64,${d}" style="width:${imgW}px;height:${imgH}px;border-radius:28px;box-shadow:0 12px 36px rgba(0,0,0,.5)"></div>`;
  }).join('');
  await p.setContent(`<html><body style="margin:0;width:${W}px;height:${H}px;background:#0E2240;display:flex;justify-content:center;gap:70px;padding-top:40px;box-sizing:border-box;font-family:'Helvetica Neue',Arial,'Liberation Sans',sans-serif">${html}</body></html>`);
  await sleep(800);
  await p.screenshot({ path: `${OUT}/email-3.jpg`, type: 'jpeg', quality: 88 });
  console.log('email-3.jpg');
  await pc.close();
} finally {
  await browser.close();
}
