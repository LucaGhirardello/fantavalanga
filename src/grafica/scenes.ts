// The scenes of the prototypes page (assets/grafica/riferimenti/stile-illustrato.html)
// as SVG text, for the app's screens. Coordinates as in the prototypes.

import { BG, BG4, CAT_TAIL, CD, DEFS, SZ_O, T, bonusFrame, catSvg, gate, groomBand, tree } from './engine-extra';

import { skierGroup, svgDoc, type Fit, type SkierOptions } from './index';

// ---------- A1: one slot of the team, 74 × 86 ----------

export const SLOT = { width: 74, height: 86, feetX: 37, feetY: 72, scale: 1.08 };

/** Sky, a snowy hill and a small fir tree behind the skier of a slot. */
export function slotBackground(): string {
  return svgDoc(
    `0 0 ${SLOT.width} ${SLOT.height}`,
    `<rect width="74" height="86" fill="url(#skyd)"/><path d="M0 56 Q30 44 74 50 V86 H0Z" fill="url(#snowg)"/>${tree(64, 58, 0.4)}`,
  );
}

/** The skier of a slot, in the same 74 × 86 box (to lay over the background). */
export function slotSkier(o: SkierOptions): string {
  return svgDoc(`0 0 ${SLOT.width} ${SLOT.height}`, `<g transform="translate(${SLOT.feetX} ${SLOT.feetY}) scale(${SLOT.scale})">${skierGroup(o)}</g>`);
}

// ---------- A4: the budget as a slope groomed by the snowcat ----------

export const BUDGET_BAR = { width: 300, height: 52 };

/**
 * The bar is a slope: the snowcat moves along it in proportion to the credits spent
 * (v = 0–100+), leaving corduroy behind, as wide as its tiller; fresh snow in front.
 * Over 100 the groomed part turns red. From the prototype's cat().
 */
export function budgetBar(v: number): string {
  const p = Math.min(v, 100) / 100, over = v > 100, W = 212, x0 = 20, red = over ? '#D7263D' : null, by = 22, K = 22 / (CD * SZ_O);
  const tail = x0 + W * p, xx = tail + CAT_TAIL * K, gy = by + 22;
  const fresh = [...Array(15)].map((_, i) => `<ellipse cx="${x0 + 8 + i * 14}" cy="${by + 5 + (i % 3) * 6}" rx="${2.4 + (i % 2)}" ry="1.3" fill="#DCE6F3"/>`).join('');
  return svgDoc(
    `0 0 ${BUDGET_BAR.width} ${BUDGET_BAR.height}`,
    `<rect x="${x0}" y="${by}" width="${W}" height="22" rx="11" fill="#FFFFFF" stroke="#C9D6EA"/>${fresh}
    <clipPath id="budget-clip"><rect x="${x0}" y="${by}" width="${W}" height="22" rx="11"/></clipPath>
    <g clip-path="url(#budget-clip)"><g transform="translate(${xx} ${gy}) scale(${K})">${groomBand((x0 - 20 - xx) / K, red)}</g></g>
    <g transform="translate(${xx} ${gy}) scale(${K})">${catSvg(false)}</g>`,
  );
}

export { BG, BG4, DEFS, T, bonusFrame, gate };

// ---------- S7: loading, a snowball rolling and growing down the slope ----------

export const LOADER = { width: 300, height: 120 };

/**
 * From assets/grafica/disegni/caricamento-palla-di-neve.svg (definitive, 16/11).
 * Animated with SMIL (the browser moves it by itself); `still` draws one frame.
 */
export function loaderSvg(still: boolean | 'slope' = false): string {
  const ball = `<circle r="12" fill="#FFFFFF" stroke="#C9D6EA"/><path d="M-6 -4 a8 8 0 0 1 10 -3" stroke="#DCE6F3" stroke-width="2" fill="none"/><circle cx="4" cy="4" r="2" fill="#DCE6F3"/>`;
  const slope = `<rect width="300" height="120" fill="url(#skyd)"/><path d="M-10 60 L310 105 V120 H-10Z" fill="url(#snowg)"/>`;
  if (still === 'slope') return svgDoc('0 0 300 120', slope);
  if (still) return svgDoc('0 0 300 120', `${slope}<g transform="translate(150 80) scale(0.9) translate(0 -12)">${ball}</g>`);
  return svgDoc(
    '0 0 300 120',
    `${slope}<g><animateMotion dur="2.4s" repeatCount="indefinite" path="M-30 52 L320 101"/>
    <g><animateTransform attributeName="transform" type="scale" values="0.5;1.2" dur="2.4s" repeatCount="indefinite"/>
      <g transform="translate(0 -12)"><g><animateTransform attributeName="transform" type="rotate" values="0;720" dur="2.4s" repeatCount="indefinite"/>${ball}</g></g></g></g>`,
  );
}

// ---------- E4: empty screens, 252 × 300 ----------

export const EMPTY_SCENE = { width: 252, height: 300 };

/** No league: sky, mountains, snow, three firs and the cable of the chairlift. */
export function chairliftBackground(): string {
  return svgDoc(
    '0 0 252 300',
    `<rect width="252" height="300" fill="url(#skyd)"/>
    <path d="M-10 200 L40 150 L70 168 L120 120 L160 156 L200 136 L262 176 V300 H-10Z" fill="url(#mt)" opacity=".7"/>
    <path d="M120 120 L106 148 L116 144 L124 156 L132 142 L142 150Z" fill="#FBFCFE"/>
    <path d="M-10 248 Q126 226 262 246 V300 H-10Z" fill="url(#snowg)"/>${tree(24, 262, 0.9)}${tree(232, 258, 1)}${tree(212, 268, 0.8)}
    <path d="M-10 30 L262 72" stroke="#2D3048" stroke-width="1.4"/>`,
  );
}

/** Where the chair hangs from the cable (it swings around this point). */
export const CHAIR_PIVOT = { x: 126, y: 49 };

/** The six-seat chair, five seats empty. */
export function chairSvg(): string {
  const seats = [...Array(6)]
    .map((_, i) => `<rect x="${-45 + i * 15}" y="27" width="13" height="7" rx="2" fill="#BAC4D6"/><rect x="${-45 + i * 15}" y="12" width="13" height="13" rx="2" fill="#D2DAE6"/>`)
    .join('');
  return svgDoc(
    '0 0 252 300',
    `<g transform="translate(126 49) scale(1.65)">
      <path d="M0 0 V12 M-6 1 H6" stroke="#33384A" stroke-width="2"/><path d="M0 12 V27 M-47 12 H47" stroke="#33384A" stroke-width="2"/>
      ${seats}<path d="M-47 12 V36 H47 V12" fill="none" stroke="#33384A" stroke-width="2"/><path d="M-47 46 H47" stroke="#33384A" stroke-width="1.6"/><path d="M-47 36 V46 M47 36 V46" stroke="#33384A" stroke-width="1.4"/>
    </g>`,
  );
}

/** The lonely skier sitting on the first seat (pastel blue: nobody chosen yet). */
export function chairSkierSvg(): string {
  return svgDoc('0 0 252 300', `<g transform="translate(126 49) scale(1.65)"><g transform="translate(-32 34) scale(.95)">${skierGroup({ gender: 'M', pose: 'sit' })}</g></g>`);
}

/** No points yet: mountains, firs and the fresh, bumpy slope. */
export function pisteBackground(): string {
  return svgDoc(
    '0 0 252 300',
    `<rect width="252" height="300" fill="url(#skyd)"/>
    <path d="M-10 160 L50 100 L80 122 L130 70 L170 112 L210 92 L262 130 V300 H-10Z" fill="url(#mt)"/>
    <path d="M130 70 L114 104 L126 100 L134 114 L142 98 L152 106Z M50 100 L40 118 L52 114 L58 124Z" fill="#FBFCFE"/>
    ${tree(10, 206, 0.9)}${tree(30, 214, 1.1)}${tree(232, 204, 0.9)}${tree(214, 212, 1)}
    <path d="M-10 200 Q126 186 262 200 V300 H-10Z" fill="#FFFFFF"/>
    ${[...Array(40)].map((_, i) => `<ellipse cx="${(i * 29) % 262}" cy="${214 + ((i * 13) % 70)}" rx="${3 + (i % 4)}" ry="1.4" fill="#DCE6F3"/>`).join('')}`,
  );
}

/** Snowcat scale on the slope. */
const PISTE_K = 0.62;
/** Where the red snowcat is at phase 0–1 of its pass (null after it left: perfect slope). */
export function snowcatX(phase: number): number {
  return phase < 0.8 ? -70 + (420 * phase) / 0.8 : 350;
}

/** The red snowcat at x (from -70 to 350) with corduroy behind it, only where it passed. */
export function snowcatSvg(x: number, opacity = 1, withCat = true): string {
  return svgDoc(
    '0 0 252 300',
    `<g opacity="${opacity}"><g transform="translate(${x} 250) scale(${PISTE_K})">${groomBand((-20 - x) / PISTE_K, null)}${withCat ? catSvg(true) : ''}</g></g>`,
  );
}

// ---------- E1: welcome, scenes of 260 × 160 ----------

export const INTRO_SCENE = { width: 260, height: 160 };
const SYS_FONT = 'font-family="-apple-system,system-ui,Segoe UI,Roboto,sans-serif"';

/** Page 1 background with the two labels; the six skiers are separate layers (they breathe). */
export function introSixBackground(): string {
  return svgDoc(
    '0 0 260 160',
    `${BG}<text x="62" y="152" text-anchor="middle" font-size="9" font-weight="800" fill="#C4467F" ${SYS_FONT}>DONNE</text><text x="174" y="152" text-anchor="middle" font-size="9" font-weight="800" fill="#2457B0" ${SYS_FONT}>UOMINI</text>`,
  );
}

/** Feet of the six skiers of page 1 (three women, then three men). */
export const INTRO_SIX = [28, 62, 96, 140, 174, 208].map((x, i) => ({ x, y: 128, gender: (i < 3 ? 'F' : 'M') as 'F' | 'M' }));

/** One skier of page 1, in the scene's box. */
export function introSixSkier(i: number): string {
  const s = INTRO_SIX[i];
  return svgDoc('0 0 260 160', T(s.x, s.y, 0.95, skierGroup({ gender: s.gender })));
}

/** Page 2: the snowcat grooms the bar from 0 to 100 credits (v), the number above. */
export function introCredits(v: number, unit: string): string {
  const p = Math.min(v, 100) / 100, W = 212, x0 = 20, by = 64, K = 22 / (CD * SZ_O);
  const xx = x0 + W * p + CAT_TAIL * K, gy = by + 22;
  const fresh = [...Array(15)].map((_, i) => `<ellipse cx="${x0 + 8 + i * 14}" cy="${by + 5 + (i % 3) * 6}" rx="${2.4 + (i % 2)}" ry="1.3" fill="#DCE6F3"/>`).join('');
  return svgDoc(
    '0 0 260 160',
    `${BG}<svg x="0" y="34" width="260" height="96" viewBox="0 0 300 110">
      <rect x="${x0}" y="${by}" width="${W}" height="22" rx="11" fill="#FFFFFF" stroke="#C9D6EA"/>${fresh}
      <clipPath id="intro-clip"><rect x="${x0}" y="${by}" width="${W}" height="22" rx="11"/></clipPath>
      <g clip-path="url(#intro-clip)"><g transform="translate(${xx} ${gy}) scale(${K})">${groomBand((x0 - 20 - xx) / K, null)}</g></g>
      <g transform="translate(${xx} ${gy}) scale(${K})">${catSvg(true)}</g>
      <text x="150" y="26" text-anchor="middle" font-size="22" font-weight="800" fill="#0E2240" ${SYS_FONT}>${Math.round(v)} <tspan font-size="13">${unit}</tspan></text>
    </svg>`,
  );
}

/** Page 3: the captain with the "C" on the chest, and ×2. */
export function introCaptain(): string {
  return svgDoc(
    '0 0 260 160',
    `${BG}${T(118, 130, 1.9, skierGroup({ gender: 'M', nation: 'SUI', captain: true }))}<text x="180" y="80" font-size="28" font-weight="800" fill="#F2B21B" stroke="#fff" stroke-width="1" paint-order="stroke" ${SYS_FONT}>×2</text>`,
  );
}

/** Page 4: the skier crosses the skis, falls and rolls into a snowball (phase 0–1). */
export function introFall(phase: number): string {
  return svgDoc('0 0 260 160', `${BG4}${bonusFrame(phase)}`);
}

// ---------- A7: the team presented at sunset, 252 × 542 ----------

export const SUNSET = { width: 252, height: 542, gateY: 394 };
const SUNSET_SKY = `<linearGradient id="s7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2F6E"/><stop offset=".35" stop-color="#C6729A"/><stop offset=".55" stop-color="#F4A487"/><stop offset="1" stop-color="#FFD2A0"/></linearGradient>`;

/** x of gate i (0–5), women first. */
export const sunsetGateX = (i: number) => 22 + i * 41.5;

function sunsetBody(): string {
  return `<defs>${SUNSET_SKY}</defs><rect width="252" height="542" fill="url(#s7)"/><circle cx="196" cy="236" r="70" fill="#FFD3A0" opacity=".35"/>
    <path d="M-10 300 L30 240 L60 262 L100 200 L140 250 L170 226 L210 262 L262 236 V542 H-10Z" fill="#C98E86"/>
    <path d="M100 200 L84 236 L96 232 L104 246 L114 228 L124 236Z M30 240 L22 256 L34 252 L40 262Z M170 226 L160 246 L172 242 L180 252Z" fill="#FFE4E2"/>
    <path d="M100 200 L140 250 L120 300 L104 250Z" fill="#6C4E6A" opacity=".6"/>
    <path d="M-10 360 Q126 330 262 360 V542 H-10Z" fill="#FFF0EA"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<g transform="translate(${sunsetGateX(i)} ${SUNSET.gateY}) scale(.72)">${gate()}</g>`).join('')}`;
}

function sunsetSkierBody(i: number, o: SkierOptions): string {
  return `<g transform="translate(${sunsetGateX(i)} ${SUNSET.gateY}) scale(.72)">${T(-12, 0, 1, skierGroup({ ...o, pose: 'ready' }))}</g>`;
}

/**
 * Sunset in the mountains with the six start gates. On screens taller than the
 * scene it keeps its whole width, stuck to the bottom (the sky colour fills the
 * top); on wider ones it covers the screen.
 */
export function sunsetBackground(fit: Fit): string {
  return svgDoc('0 0 252 542', sunsetBody(), '', fit);
}

/** Skier of gate i in the starting position, in the same box (to animate on its own). */
export function sunsetSkier(i: number, o: SkierOptions, fit: Fit): string {
  return svgDoc('0 0 252 542', sunsetSkierBody(i, o), '', fit);
}

/**
 * The picture to share: the sunset with the six skiers in their gates, "LA TUA
 * SQUADRA", the team name and the link. `view` is the part of the scene to show
 * (vertical for stories, square for WhatsApp); size in pixels.
 */
export function sharePoster(o: { width: number; height: number; view: { y: number; h: number }; teamName: string; skiers: SkierOptions[]; nameY: number; linkY: number; link: string }): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const nameSize = Math.min(24, 230 / Math.max(6, o.teamName.length) * 1.7);
  const texts = `<text x="126" y="${o.nameY - nameSize - 4}" text-anchor="middle" font-size="7.5" font-weight="700" letter-spacing="1.4" fill="#FFFFFF" opacity=".9" ${SYS_FONT}>LA TUA SQUADRA</text>
    <text x="126" y="${o.nameY}" text-anchor="middle" font-size="${nameSize.toFixed(1)}" font-weight="800" fill="#FFFFFF" ${SYS_FONT}>${esc(o.teamName)}</text>
    <text x="146" y="${o.linkY}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#6C4E6A" ${SYS_FONT}>${esc(o.link)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.width}" height="${o.height}" viewBox="0 ${o.view.y} 252 ${o.view.h}" preserveAspectRatio="xMidYMid slice">${DEFS}${sunsetBody()}${o.skiers
    .map((s, i) => sunsetSkierBody(i, s))
    .join('')}${texts}</svg>`;
}
