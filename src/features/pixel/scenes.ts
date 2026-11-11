// Pixel-art scenes ported from the prototypes page (assets/pixel/riferimenti,
// initA7p, initE4p, initE4q). Each one draws through `px`, so the same drawing
// works as SVG in the app and on a canvas for the shared image.

export type Px = (colour: string, x: number, y: number, w?: number, h?: number) => void;

const OUTLINE = '#181425';

function line(px: Px, x0: number, y0: number, x1: number, y1: number, c: string) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    px(c, x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}

/** Mountain ridge from a list of [x, y] points: rock with a snowy edge. */
function ridge(px: Px, width: number, points: number[][], bottom: number, rock: string, snow: string) {
  for (let xx = 0; xx < width; xx++) {
    let i = 0;
    while (i < points.length - 1 && points[i + 1][0] <= xx) i++;
    const a = points[i];
    const b = points[Math.min(i + 1, points.length - 1)];
    const t = b[0] === a[0] ? 0 : (xx - a[0]) / (b[0] - a[0]);
    const top = Math.round(a[1] + (b[1] - a[1]) * t);
    px(rock, xx, top, 1, bottom - top);
    px(snow, xx, top, 1, 2);
  }
}

function tree(px: Px, tx: number, ty: number, tall = false) {
  px('#225c4a', tx + 2, ty, 1, 1);
  px('#225c4a', tx + 1, ty + 1, 3, 2);
  px('#163e34', tx, ty + 3, 5, 2);
  if (tall) {
    px('#225c4a', tx + 1, ty + 5, 3, 2);
    px('#50321e', tx + 2, ty + 7, 1, 2);
  } else px('#50321e', tx + 2, ty + 5, 1, 2);
}

// ---------- A7: night in the mountains, floodlights, six start gates ----------

export const NIGHT = { width: 74, height: 157 };
/** Centre and top of each start gate, in scene pixels (women first, then men). */
export const GATES: [number, number][] = [
  [12, 50],
  [37, 50],
  [62, 50],
  [12, 83],
  [37, 83],
  [62, 83],
];

export function drawNight(px: Px) {
  const { width: W, height: H } = NIGHT;
  const band = ['#0b1430', '#0e1a3d', '#122149', '#172a57'];
  for (let y = 0; y < 62; y++) px(band[Math.min(3, Math.floor(y / 16))], 0, y, W, 1);
  for (const [x, y] of [[5, 6], [14, 20], [26, 9], [40, 15], [52, 5], [63, 18], [69, 8], [33, 26], [8, 32], [58, 30], [20, 38], [47, 36]]) px('#ffffff', x, y);
  // Floodlight beams, in steps.
  for (let y = 0; y < 60; y++) {
    const w = Math.floor(3 + y * 0.35);
    px('rgba(143,211,244,0.16)', Math.floor(2 + y * 0.22), y, w, 1);
    px('rgba(143,211,244,0.16)', Math.floor(W - 2 - y * 0.22 - w), y, w, 1);
  }
  ridge(px, W, [[0, 52], [8, 44], [14, 48], [22, 38], [30, 46], [38, 40], [46, 47], [54, 36], [62, 45], [70, 41], [74, 46]], 62, '#22345f', '#c9d6ea');
  for (let y = 62; y < H; y++) px(y < 66 ? '#cfdcef' : '#e6eef9', 0, y, W, 1);
  for (const [x, y] of [[6, 80], [30, 96], [60, 84], [18, 120], [50, 128], [66, 110], [10, 140], [40, 146]]) px('#d6e2f2', x, y, 4, 1);
  for (const [cx, cy] of GATES) {
    px('#0E2240', cx - 9, cy, 2, 20);
    px('#0E2240', cx + 7, cy, 2, 20);
    px('#D62839', cx - 9, cy, 18, 3);
    px('#b8c7dc', cx - 7, cy + 20, 14, 1);
  }
}

// ---------- E4: six-seat chairlift with the liftie waving ----------

export const CHAIRLIFT = { width: 74, height: 72 };

export function drawChairliftBackground(px: Px) {
  const { width: W } = CHAIRLIFT;
  ['#78b2e4', '#86bbe8', '#94c4ec', '#a2cdf0'].forEach((c, i) => px(c, 0, i * 10, W, 10));
  px('#a2cdf0', 0, 40, W, 20);
  ridge(px, W, [[0, 40], [10, 30], [18, 36], [28, 24], [38, 34], [48, 27], [58, 35], [66, 29], [74, 36]], 52, '#aabedc', '#ecf2fa');
  px('#ecf2fa', 0, 52, W, 20);
  px('#dce6f4', 0, 52, W, 1);
  for (const [tx, ty] of [[4, 44], [12, 46], [50, 45]]) tree(px, tx, ty, true);
  line(px, 0, 13, 73, 3, '#3a3a4a');
  // Station.
  px(OUTLINE, 55, 46, 19, 1);
  px('#ecf2fa', 56, 44, 17, 2);
  px('#8c5a32', 57, 47, 15, 11);
  px('#6e4426', 57, 47, 15, 1);
  px('#a2cdf0', 60, 50, 4, 3);
  px(OUTLINE, 59, 49, 6, 1);
}

/** The chair (46x34) with one skier on the first seat; drawn apart so it can swing. */
export const CHAIR = { width: 46, height: 34 };

export function drawChair(px: Px) {
  px(OUTLINE, 22, 0, 3, 15);
  px('#8a93a6', 23, 0, 1, 15);
  px(OUTLINE, 3, 13, 40, 2);
  px(OUTLINE, 2, 14, 42, 8);
  for (let i = 0; i < 6; i++) {
    px('#2c4c8a', 3 + i * 7, 15, 6, 6);
    px('#3d63ad', 3 + i * 7, 15, 6, 1);
  }
  px(OUTLINE, 2, 22, 42, 3);
  px('#8a93a6', 3, 23, 40, 1);
  px(OUTLINE, 2, 25, 1, 6);
  px(OUTLINE, 43, 25, 1, 6);
  px(OUTLINE, 2, 30, 42, 1);
  // The lonely skier.
  px(OUTLINE, 4, 6, 7, 1); px(OUTLINE, 3, 7, 1, 5); px(OUTLINE, 11, 7, 1, 5); px('#f5f5fa', 4, 7, 7, 3); px('#ffffff', 5, 7, 2, 1);
  px('#ffaa28', 6, 10, 5, 2); px(OUTLINE, 6, 10, 1, 2); px('#f0be96', 4, 10, 2, 2);
  px(OUTLINE, 3, 12, 9, 1); px('#dc3c32', 3, 13, 9, 7); px('#a02428', 3, 13, 2, 7); px('#fa785a', 8, 14, 2, 1); px(OUTLINE, 2, 13, 1, 7); px(OUTLINE, 12, 13, 1, 6);
  px('#28345c', 3, 20, 10, 3); px('#46568c', 9, 20, 3, 1);
  px('#28345c', 11, 23, 3, 5); px(OUTLINE, 14, 23, 1, 5); px('#be8c1e', 10, 27, 4, 2);
  px('#14829f', 6, 29, 13, 1); px('#28c8dc', 6, 28, 13, 1); px(OUTLINE, 5, 29, 1, 1); px('#28c8dc', 19, 27, 1, 1);
}

/** The liftie in the orange jacket, one arm up or down. */
export function drawLiftie(px: Px, up: boolean) {
  px(OUTLINE, 47, 52, 5, 1); px('#d23c32', 47, 53, 5, 2); px('#f0be96', 48, 55, 3, 2); px(OUTLINE, 48, 55, 1, 1);
  px(OUTLINE, 46, 57, 7, 1); px('#f28c28', 46, 58, 7, 6); px('#ffd23c', 46, 60, 7, 1); px('#28345c', 47, 64, 2, 5); px('#28345c', 50, 64, 2, 5); px(OUTLINE, 46, 69, 3, 1); px(OUTLINE, 50, 69, 3, 1);
  if (up) {
    px('#f28c28', 44, 53, 2, 5);
    px('#f0be96', 44, 51, 2, 2);
  } else {
    px('#f28c28', 43, 58, 3, 2);
    px('#f0be96', 41, 57, 2, 2);
  }
  px('#f28c28', 53, 58, 2, 5);
  px('#f0be96', 53, 63, 2, 1);
}

// ---------- E4: red snowcat grooming the slope ----------

export const PISTE = { width: 74, height: 72 };
/** Frames of one pass: 70 crossing, then 20 of a perfect slope. */
export const SNOWCAT_CYCLE = 90;

const BUMPS = [[3, 48], [9, 55], [15, 50], [22, 60], [27, 53], [33, 47], [38, 58], [44, 51], [49, 63], [55, 49], [60, 56], [66, 61], [70, 50], [6, 64], [18, 67], [30, 65], [42, 68], [57, 66], [68, 68], [12, 59], [36, 52], [51, 57], [63, 46]];

export function drawPisteBackground(px: Px) {
  const { width: W } = PISTE;
  ['#78b2e4', '#86bbe8', '#94c4ec', '#a2cdf0'].forEach((c, i) => px(c, 0, i * 9, W, 9));
  px('#a2cdf0', 0, 36, W, 8);
  ridge(px, W, [[0, 34], [9, 24], [17, 30], [27, 18], [37, 28], [46, 21], [56, 29], [65, 22], [74, 30]], 44, '#aabedc', '#ecf2fa');
  for (const [tx, ty] of [[2, 36], [9, 38], [60, 37], [67, 35]]) tree(px, tx, ty);
}

/** The slope: fresh, bumpy snow ahead of the snowcat and corduroy behind it. */
export function drawPiste(px: Px, groomedTo: number) {
  const { width: W, height: H } = PISTE;
  const g = Math.max(0, Math.min(W, Math.round(groomedTo)));
  px('#f6f9fd', 0, 44, W, 28);
  px('#e4ecf7', 0, 44, W, 1);
  for (const [bx, by] of BUMPS) {
    if (bx >= g) {
      px('#ffffff', bx, by, 3, 1);
      px('#d4dfee', bx, by + 1, 3, 1);
    }
  }
  for (let y = 45; y < H; y++) px(y % 2 === 0 ? '#dfe8f5' : '#f0f5fb', 0, y, g, 1);
  if (g > 0) px('#c9d6ea', 0, 44, g, 1);
}

export function drawSnowcat(px: Px, cx: number, f: number) {
  const X = Math.round(cx);
  const Y = 50;
  px(OUTLINE, X - 5, Y + 8, 5, 6); px('#8a93a6', X - 4, Y + 9, 3, 4);
  px(OUTLINE, X, Y + 10, 22, 6); px('#3a3a4a', X + 1, Y + 11, 20, 4);
  for (let i = 0; i < 5; i++) px('#8a93a6', X + 2 + i * 4 + (f % 2 ? 1 : 0), Y + 12, 2, 2);
  px(OUTLINE, X + 1, Y + 3, 20, 8); px('#d62839', X + 2, Y + 4, 18, 6); px('#ff6b76', X + 2, Y + 4, 18, 1);
  px(OUTLINE, X + 9, Y - 4, 11, 8); px('#d62839', X + 10, Y - 3, 9, 7); px('#a2d8f4', X + 11, Y - 2, 7, 3); px('#ffffff', X + 11, Y - 2, 2, 1);
  px(f % 4 < 2 ? '#ffaa28' : '#be8c1e', X + 13, Y - 6, 3, 2);
  px(OUTLINE, X + 21, Y + 5, 3, 10); px('#c9ced8', X + 22, Y + 6, 1, 8);
  px('#3a3a4a', X + 6, Y - 1, 2, 4);
  const pf = f % 6;
  px('#ffffff', X + 5 - pf, Y - 3 - pf, 3, 2);
  px('#e4ecf7', X + 2 - pf, Y - 6 - pf, 2, 2);
}

/** Where the snowcat is at frame f of its cycle (null while the slope rests). */
export function snowcatAt(f: number): number | null {
  const t = f % SNOWCAT_CYCLE;
  return t < 70 ? -26 + t * 1.5 : null;
}
