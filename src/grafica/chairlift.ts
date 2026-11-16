// "Nessuna lega" (SPEC 5b, E4), in the blocky three-tone style of the snowcat (prismS,
// oblique depth up and to the right). The chair is seen from the side: the cable runs
// left to right, the six-seat bench runs into the depth. The skier sits in profile on
// the farthest seat, facing where the chair goes; the five empty seats in front of him
// make it plain that he is alone. Pylons pass by with their sheave trains (rulliere)
// on both lines. Proposal of 16/11/2026 (v5), to be approved by Luca.

import { DEFS, POSE, ngon, polyS, rectS, shadeC, sk, tree } from './engine';

type Pt = [number, number];
const f2 = (n: number) => (Math.round(n * 100) / 100).toString();

// Oblique view of the lift: x is where the chair goes (to the right), y down,
// z into the depth (up and to the right, like the snowcat, but flatter so the long
// six-seat bench reads as a bench and not as a ladder).
const D: Pt = [0.55, -0.32];
const P3 = (q: Pt | number[], z: number): Pt => [q[0] + z * D[0], q[1] + z * D[1]];
/** Three-tone solid: the front outline extruded from z0 to z1 (same shading rule as the snowcat). */
function prismS(front: Pt[] | number[][], z0: number, z1: number, col: string, k: { top?: number; side?: number } = {}) {
  let F = front.map((q) => P3(q, z0));
  const area = F.reduce((a, q, i) => {
    const r = F[(i + 1) % F.length];
    return a + (q[0] * r[1] - r[0] * q[1]);
  }, 0);
  if (area < 0) F = F.reverse();
  const B = F.map((q) => [q[0] + (z1 - z0) * D[0], q[1] + (z1 - z0) * D[1]] as Pt);
  let g = '';
  for (let i = 0; i < F.length; i++) {
    const j = (i + 1) % F.length;
    const nx = F[j][1] - F[i][1];
    const ny = -(F[j][0] - F[i][0]);
    if (nx * D[0] + ny * D[1] <= 0) continue;
    const L = Math.hypot(nx, ny) || 1;
    const tone = -ny / L > 0.55 ? shadeC(col, k.top ?? 0.26) : nx / L > 0.3 ? shadeC(col, k.side ?? -0.2) : shadeC(col, (k.side ?? -0.2) * 0.5);
    g += polyS([F[i], F[j], B[j], B[i]], tone, undefined);
  }
  return g + polyS(F, col, undefined);
}

// ---------- colours ----------
const SEAT = '#2F6FE0';
const SEAT_IN = '#2A2E37';
const FRAME = '#3A3F4B';
const STEEL = '#7A8296';
const RUBBER = '#26282E';

// ---------- the chair (local units; x forward, y down, z into the depth) ----------
const SEATS = 6;
const SEAT_Z = 13; // each seat is 13 units deep along the bench
const BENCH = SEATS * SEAT_Z;
const GRIP_Z = BENCH / 2;
const HANG = 46; // grip above the cushions

/** One seat at depth z0: back rest, head rest, cushion, black inserts. */
function seat(z0: number) {
  const z1 = z0 + SEAT_Z - 1.2;
  let g = '';
  g += prismS([[-4, -19], [0, -19], [0, -1], [-4, -1]], z0, z1, SEAT, { top: 0.2, side: -0.25 });
  g += polyS([P3([0, -16], z0 + 3.2), P3([0, -16], z1 - 3.2), P3([0, -3], z1 - 3.2), P3([0, -3], z0 + 3.2)], SEAT_IN, undefined);
  g += prismS([[-4.6, -23], [-0.8, -23], [-0.8, -19], [-4.6, -19]], z0 + 2.4, z1 - 2.4, SEAT_IN, undefined);
  g += prismS([[0, -3], [13, -3], [13, 0], [0, 0]], z0, z1, SEAT, { top: 0.25, side: -0.25 });
  g += polyS([P3([2.5, -3], z0 + 3.2), P3([11, -3], z0 + 3.2), P3([11, -3], z1 - 3.2), P3([2.5, -3], z1 - 3.2)], SEAT_IN, undefined);
  return g;
}

/** The whole chair, grip of the hanger on the cable at (0, 0) of the result. */
function chair(rider: string | null) {
  let g = '';
  // Side frame: the post behind the back rests and, at the far end only, the arm of the
  // raised safety bar (at the near end it would hide the empty seats).
  const frame = (z: number, arm: boolean) =>
    prismS(rectS([-6, -24], [-5, 3], 2.2) as Pt[], z - 1.1, z + 1.1, FRAME) +
    (arm ? prismS(rectS([-6, -24], [16, -20], 2) as Pt[], z - 1, z + 1, STEEL) + prismS(rectS([16, -20], [17, 10], 2) as Pt[], z - 1, z + 1, STEEL) : '');
  g += frame(BENCH + 1, true);
  // Hanger: from the grip down and back, then the bar along the top of the back rests.
  g += prismS([[-1.5, -HANG - 4], [6.5, -HANG - 4], [6.5, -HANG + 1], [-1.5, -HANG + 1]], GRIP_Z - 3, GRIP_Z + 3, FRAME);
  g += prismS(rectS([2.5, -HANG], [-8, -HANG + 14], 3) as Pt[], GRIP_Z - 1.4, GRIP_Z + 1.4, FRAME);
  g += prismS(rectS([-8, -HANG + 14], [-6, -24], 3) as Pt[], GRIP_Z - 1.4, GRIP_Z + 1.4, FRAME);
  g += prismS([[-7.5, -26], [-4, -26], [-4, -23], [-7.5, -23]], -2, BENCH + 1, FRAME);
  // Black tub under the cushions, the full length of the bench.
  g += prismS([[-4.5, 0], [14, 0], [13, 4], [-3.5, 4]], -2, BENCH + 1, '#2B2F38');
  // The skier's seat at the far end and the skier, then the five empty seats towards us.
  const zr = (SEATS - 1) * SEAT_Z;
  g += seat(zr);
  if (rider) {
    const p = P3([4, 11.5], zr + 5);
    g += `<g transform="translate(${f2(p[0])} ${f2(p[1])}) scale(.95)">${rider}</g>`;
  }
  for (let i = SEATS - 2; i >= 0; i--) g += seat(i * SEAT_Z);
  // Foot rest along the bench and the near side frame.
  g += prismS([[15, 9], [19, 9], [19, 11], [15, 11]], -2, BENCH + 1, STEEL);
  g += frame(-2, false);
  // Translate so that the grip on the cable is at (0, 0).
  const gp = P3([2.5, -HANG - 2], GRIP_Z);
  return `<g transform="translate(${f2(-gp[0])} ${f2(-gp[1])})">${g}</g>`;
}

// ---------- pylon with sheave trains on both lines ----------
const RET = 150; // depth of the return line, behind ours
/** A sheave train hanging under the cable, centred at x = 0 on the cable (y = 0) at depth z. */
function sheaves(z: number) {
  const n = 6;
  const gap = 12;
  const r = 4.6;
  let g = '';
  const x0 = (-(n - 1) * gap) / 2;
  // Back plate, the wheels (rubber rim, steel hub), then the front plate over the axles.
  g += prismS([[x0 - 6, r - 1], [-x0 + 6, r - 1], [-x0 + 6, r + 3.5], [x0 - 6, r + 3.5]], z + 2.6, z + 4, STEEL);
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * gap;
    g += prismS(ngon(cx, r, r, r, 14) as Pt[], z - 1.6, z + 1.6, RUBBER, { top: 0.25, side: -0.1 });
    const h = P3([cx, r], z - 1.6);
    g += polyS(ngon(h[0], h[1], r * 0.45, r * 0.45, 10), '#B9C0CD', undefined);
  }
  g += prismS([[x0 - 6, r + 0.5], [-x0 + 6, r + 0.5], [-x0 + 6, r + 3.5], [x0 - 6, r + 3.5]], z - 4, z - 2.6, STEEL);
  // Rocker hanger up to the cross arm.
  g += prismS([[-2, -16], [2, -16], [2, r - 1], [-2, r - 1]], z - 1.2, z + 1.2, '#59606F');
  return g;
}
/** Pylon on our cable at (0, 0); the column stands between the two lines. */
function pylon(ground: number) {
  const zc = RET / 2;
  let g = '';
  g += sheaves(RET);
  g += prismS([[-5, -17], [5, -17], [7, ground], [-7, ground]], zc - 6, zc + 6, '#8A93A6', { top: 0.2, side: -0.22 });
  g += prismS([[-4, -24], [4, -24], [4, -16], [-4, -16]], -14, RET + 14, '#6E778A', { top: 0.25, side: -0.22 });
  return g + sheaves(0);
}

// ---------- the scene ----------
const VW = 252;
const VH = 300;
const K = 1.75; // scale of the whole lift
const CABLE: Pt = [118, 104]; // where the main chair's grip is on screen
const SLOPE = -0.16; // the cable climbs to the right
const GROUND = 150; // snow under the line, in lift units below the cable
const PYLON_GAP = 200; // lift units between pylons
const SPEED = 22; // lift units per second
const CHAIR_GAP = 110;

/** Screen point of the cable at x (lift units from the main chair), depth z. */
const onCable = (x: number, z = 0): Pt => {
  const p = P3([x, x * SLOPE], z);
  return [CABLE[0] + p[0] * K, CABLE[1] + p[1] * K];
};

/** One frame (t in seconds); `still` = the scene for "Reduce motion". */
export function chairlift3d(t: number, still = false): string {
  const T = still ? 0 : t;
  const run = T * SPEED;

  // The skier: sitting, legs swinging in turn, now and then turning to the empty seats.
  const kick = still ? 0 : Math.sin(T * 3.4);
  const look = still ? 0 : Math.max(0, Math.sin(T * 0.8)) ** 2;
  const s0 = POSE.sit as unknown as Record<string, Pt>;
  const P = {
    ...POSE.sit,
    kf: [s0.kf[0] + kick * 0.6, s0.kf[1]],
    ff: [s0.ff[0] + kick * 2.6, s0.ff[1] - Math.max(0, kick) * 1.4],
    kb: [s0.kb[0] - kick * 0.5, s0.kb[1]],
    fb: [s0.fb[0] - kick * 2, s0.fb[1] - Math.max(0, -kick) * 1.2],
    sh: [s0.sh[0] - look * 2.4, s0.sh[1]],
  };
  const swing = still ? 0 : Math.sin(T * 2.1) * 2.4;

  // Pylons sliding left (the camera rides with the chair to the right).
  const pyl: string[] = [];
  for (let i = -1; i <= 1; i++) {
    const x = i * PYLON_GAP - (run % PYLON_GAP) + 150;
    const [px, py] = onCable(x);
    if (px < -100 || px > VW + 140) continue;
    pyl.push(`<g transform="translate(${f2(px)} ${f2(py)}) scale(${K})">${pylon(GROUND + x * SLOPE)}</g>`);
  }
  // The chairs before and after ours on the same line, empty too.
  const line: string[] = [];
  for (const x of [-CHAIR_GAP * 1.3, CHAIR_GAP * 1.3]) {
    const [cx, cy] = onCable(x);
    line.push(`<g transform="translate(${f2(cx)} ${f2(cy)}) scale(${K}) rotate(${f2(Math.sin(T * 2 + x) * 2)})">${chair(null)}</g>`);
  }
  const cable = (z: number) => {
    const a = onCable(-400, z);
    const b = onCable(400, z);
    return `<path d="M${f2(a[0])} ${f2(a[1])} L${f2(b[0])} ${f2(b[1])}" stroke="#2D3048" stroke-width="1.3"/>`;
  };
  // Trees on the slope, sliding left a little slower than the pylons (they are further away).
  const trees = [...Array(9).keys()]
    .map((i) => {
      const x = ((((i * 47 - run * 0.55) % 423) + 423) % 423) - 60;
      const s = 0.8 + (i % 3) * 0.2;
      return tree(x, 236 + (i % 3) * 14 - 32 * s, s);
    })
    .join('');
  const main = `<g transform="translate(${CABLE[0]} ${CABLE[1]}) rotate(${f2(swing)}) scale(${K})">${chair(sk({ P, f: 0 }))}</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice">${DEFS}
    <rect width="${VW}" height="${VH}" fill="url(#skyd)"/>
    <path d="M-10 196 L40 146 L70 164 L120 116 L160 152 L200 132 L262 172 V300 H-10Z" fill="url(#mt)" opacity=".75"/>
    <path d="M120 116 L106 144 L116 140 L124 152 L132 138 L142 146Z" fill="#FBFCFE"/>
    <path d="M-10 238 Q126 216 262 236 V300 H-10Z" fill="url(#snowg)"/>${trees}
    ${cable(RET)}${pyl.join('')}${cable(0)}${line.join('')}${main}</svg>`;
}
