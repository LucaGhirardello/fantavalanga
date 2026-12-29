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
    viewport: { width: 400, height: 800 }, // 2:1: more of each screen fits
    frameWidth: 1350, // the framed version is 9:16 (1350x2400): Google Play now accepts only 16:9 or 9:16
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const written = [];
// raw shots are logged too: add them as they are taken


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

// Same order as the captions: the raw shots are NN-name.png, the framed ones
// NN-name.png in <dir>-captioned.
const CAPTIONS = {
  '01-benvenuto-sei-sciatori': '6 sciatori: 3 donne e 3 uomini',
  '02-squadra-editor': 'Componi la squadra con 100 fiocchi',
  '03-benvenuto-capitano': 'Il capitano vale doppio',
  '04-squadra': 'Segui le gare e i tuoi punti',
  '05-invita-amici': 'Sfida gli amici nella tua lega',
  '06-gare': 'Calendario con gli orari italiani',
  '07-presentazione': 'Presenta la tua squadra',
};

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

  // Welcome pages: page 1 and page 3 (no overlay dismissal here, "Salta" would leave).
  await page.goto(`${BASE}/intro`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  if (await page.getByText('Avanti', { exact: true }).first().isVisible().catch(() => false)) {
    await shot(page, d.dir, '01-benvenuto-sei-sciatori');
    await page.getByText('Avanti', { exact: true }).first().click();
    await sleep(900);
    await page.getByText('Avanti', { exact: true }).first().click();
    await sleep(2200);
    await shot(page, d.dir, '03-benvenuto-capitano');
  } else {
    console.log(`${d.dir}: intro not reached (${new URL(page.url()).pathname})`);
  }

  await go(page, '/');
  await shot(page, d.dir, '04-squadra');
  // The team editor (illustrated skiers, snowcat budget bar); nothing is saved.
  await page.getByText('Modifica la squadra', { exact: true }).first().click().catch(() => {});
  await settle(page);
  await shot(page, d.dir, '02-squadra-editor');

  // League page: code, WhatsApp button and QR; the empty standings below are hidden.
  await go(page, '/leagues');
  const card = page.getByText('Codice invito', { exact: false }).first();
  if (await card.isVisible().catch(() => false)) {
    await card.click();
    await page.waitForURL((u) => u.pathname.startsWith('/league'), { timeout: 15000 }).catch(() => {});
    await settle(page);
    await page.getByText('Classifica della lega', { exact: true }).first().evaluate((el) => {
      el.parentElement.style.display = 'none';
    }).catch(() => {});
    await page.getByText('Gestisci la lega', { exact: false }).first().evaluate((el) => {
      el.parentElement.style.display = 'none';
    }).catch(() => {});
    await sleep(800);
    await shot(page, d.dir, '05-invita-amici');
  } else {
    console.log(`${d.dir}: league page not reached`);
  }

  await go(page, '/races');
  await shot(page, d.dir, '06-gare');

  // Team presentation at sunset: wait for the animation to finish.
  await page.goto(`${BASE}/presentation`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  await sleep(6000);
  if (new URL(page.url()).pathname === '/presentation') {
    await shot(page, d.dir, '07-presentazione');
  } else {
    console.log(`${d.dir}: presentation not reached (${new URL(page.url()).pathname})`);
  }
  await ctx.close();
}

// Store frames: navy background, headline, the raw shot below with rounded corners.
async function captioned(browser, d) {
  const W = d.viewport.width * d.deviceScaleFactor;
  const H = d.viewport.height * d.deviceScaleFactor;
  const FW = d.frameWidth ?? W; // frame width; the shot and the headline keep their size, centred
  const side = (FW - W) / 2;
  const dir = `${OUT}/${d.dir}-captioned`;
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: FW, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const imgH = Math.round(H * 0.8);
  const imgW = Math.round((imgH * W) / H);
  for (const [name, text] of Object.entries(CAPTIONS)) {
    const src = `${OUT}/${d.dir}/${name}.png`;
    let data;
    try { data = readFileSync(src).toString('base64'); } catch { continue; }
    await page.setContent(`<html><body style="margin:0;width:${FW}px;height:${H}px;background:#0E2240;position:relative;overflow:hidden;font-family:'Helvetica Neue',Arial,'Liberation Sans',sans-serif">
      <div style="position:absolute;left:${side + W * 0.06}px;right:${side + W * 0.06}px;top:${H * 0.03}px;height:${H * 0.11}px;display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;font-weight:800;font-size:${Math.round(W * 0.07)}px;line-height:1.12">${text}</div>
      <img src="data:image/png;base64,${data}" style="position:absolute;left:${(FW - imgW) / 2}px;top:${H * 0.16}px;width:${imgW}px;height:${imgH}px;border-radius:${Math.round(imgW * 0.04)}px;box-shadow:0 ${Math.round(H * 0.01)}px ${Math.round(H * 0.03)}px rgba(0,0,0,0.5)"></body></html>`);
    await sleep(400);
    await page.screenshot({ path: `${dir}/${name}.png` });
    written.push(`${dir}/${name}.png`);
  }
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
  for (const d of DEVICES) await captioned(browser, d);
  await graphics(browser);
} finally {
  await browser.close();
}
for (const f of written) console.log(`${f} ${pngSize(f)}`);
