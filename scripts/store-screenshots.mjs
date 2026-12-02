// Store screenshots (App Store + Google Play) from the live web app, logged in with the
// demo account. Runs in CI only (.github/workflows/store-screenshots.yml): needs
// DEMO_EMAIL and DEMO_PASSWORD in the environment and Playwright with Chromium.
// Writes store-screenshots/ios/NN-name.png, android/NN-name.png, play-feature-graphic.png,
// play-icon-512.png. Logs only file names and pixel sizes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'https://fantavalanga.com';
const EMAIL = process.env.DEMO_EMAIL;
const PASSWORD = process.env.DEMO_PASSWORD;
if (!EMAIL || !PASSWORD) throw new Error('DEMO_EMAIL and DEMO_PASSWORD are required');
console.log(`::add-mask::${EMAIL}`);
console.log(`::add-mask::${PASSWORD}`);

const OUT = 'store-screenshots';
const DEVICES = [
  {
    dir: 'ios',
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  {
    dir: 'android',
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const written = [];

function pngSize(file) {
  const b = readFileSync(file);
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
}

async function settle(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  // Wait until no loading indicator is left (spinners are ARIA progressbars on RN web).
  await page.waitForFunction(() => !document.querySelector('[role="progressbar"]'), null, { timeout: 15000 }).catch(() => {});
  await sleep(1800);
}

// Closes the intro and the guided tour if they show up.
async function dismissOverlays(page) {
  for (let i = 0; i < 12; i++) {
    const intro = page.getByText('Salta', { exact: true }).first();
    const done = page.getByText('Fine', { exact: true }).first();
    if (await intro.isVisible().catch(() => false)) await intro.click().catch(() => {});
    else if (await done.isVisible().catch(() => false)) await done.click().catch(() => {});
    else break;
    await sleep(800);
  }
}

async function go(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  await dismissOverlays(page);
  await settle(page);
}

async function shot(page, dir, name) {
  const file = `${OUT}/${dir}/${name}.png`;
  await page.screenshot({ path: file });
  written.push(file);
}

async function login(page) {
  await go(page, '/login');
  await page.getByText('Hai una password?', { exact: false }).first().click();
  await page.getByPlaceholder('nome@esempio.it').fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.getByText('Entra', { exact: true }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await settle(page);
  await dismissOverlays(page);
}

async function captureDevice(browser, d) {
  mkdirSync(`${OUT}/${d.dir}`, { recursive: true });
  const ctx = await browser.newContext({
    viewport: d.viewport,
    deviceScaleFactor: d.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    userAgent: d.userAgent,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
  });
  const page = await ctx.newPage();
  await login(page);

  await go(page, '/');
  await shot(page, d.dir, '01-squadra');

  // League page: the first league of the demo account.
  await go(page, '/leagues');
  const card = page.getByText('Codice invito', { exact: false }).first();
  let leagueOk = false;
  if (await card.isVisible().catch(() => false)) {
    await card.click();
    await page.waitForURL((u) => u.pathname.startsWith('/league'), { timeout: 15000 }).catch(() => {});
    await settle(page);
    leagueOk = page.url().includes('/league');
  }
  if (leagueOk) {
    await page.getByText('Classifica della lega', { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
    await page.getByText('Classifica della lega', { exact: true }).first().evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {});
    await sleep(800);
    await shot(page, d.dir, '02-classifica-lega');
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('*')) if (el.scrollTop > 0) el.scrollTop = 0;
    });
    await sleep(600);
    await shot(page, d.dir, '03-invita-amici');
  } else {
    console.log(`${d.dir}: league page not reached`);
  }

  await go(page, '/races');
  await shot(page, d.dir, '04-gare');

  await go(page, '/standings');
  await shot(page, d.dir, '05-classifiche');
  await ctx.close();
}

async function graphics(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const icon = `data:image/png;base64,${readFileSync('assets/images/icon.png').toString('base64')}`;
  await page.setContent(
    `<html><body style="margin:0;width:1024px;height:500px;background:#0E2240;display:flex;align-items:center;justify-content:center;gap:48px;font-family:'Helvetica Neue',Arial,sans-serif;color:#fff">
      <img src="${icon}" style="width:260px;height:260px;border-radius:56px">
      <div><div style="font-size:88px;font-weight:800;letter-spacing:-1px">FantaValanga</div>
      <div style="font-size:36px;margin-top:14px;color:#BFD4F2">Il fantasy game dello sci alpino</div></div></body></html>`,
  );
  await sleep(500);
  await page.screenshot({ path: `${OUT}/play-feature-graphic.png` });
  written.push(`${OUT}/play-feature-graphic.png`);
  await ctx.close();

  const ic = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  const p2 = await ic.newPage();
  await p2.setContent(`<html><body style="margin:0"><img src="${icon}" style="width:512px;height:512px;display:block"></body></html>`);
  await sleep(500);
  await p2.screenshot({ path: `${OUT}/play-icon-512.png` });
  written.push(`${OUT}/play-icon-512.png`);
  await ic.close();
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const d of DEVICES) await captureDevice(browser, d);
  await graphics(browser);
} finally {
  await browser.close();
}
for (const f of written) console.log(`${f} ${pngSize(f)}`);
