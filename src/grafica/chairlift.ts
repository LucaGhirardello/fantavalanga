// "Nessuna lega" (SPEC 5b, E4) in perspective: the six-seat chair in front, built
// with the three-tone solids of the snowcat (prismS: depth up and to the right);
// the cable runs away towards the mountains, with empty chairs and pylons getting
// smaller and paler; the lonely skier swings his legs and looks around.
// Proposal of 16/11/2026, to be approved by Luca before it replaces the flat one.

import { DEFS, POSE, lineS, prismS, rectS, shadeC, sk, tree } from './engine';

type Pt = [number, number];

const STEEL = '#5E6577';
const SEAT = '#3F6FC4';
const SEAT_W = 13;
const SEAT_GAP = 2;
const HALF = (6 * SEAT_W + 5 * SEAT_GAP) / 2; // 44
const HANG = 20; // extra length of the hanger below the grip

/** One chair, grip of the hanger on the cable at (0, 0); `skier` sits on the first seat on the left. */
function chair(skier: string | null): string {
  let g = '';
  // Long hanger from the grip down to the bar along the top of the back rest.
  g += prismS(rectS([0, -HANG], [0, 12], 2.4) as Pt[], 4, 6.5, STEEL);
  g += prismS([[-HALF - 2, 11], [HALF + 2, 11], [HALF + 2, 13.4], [-HALF - 2, 13.4]], 4, 6.5, STEEL);
  // Back rests (behind), one per seat.
  for (let i = 0; i < 6; i++) {
    const x = -HALF + i * (SEAT_W + SEAT_GAP);
    g += prismS([[x, 14], [x + SEAT_W, 14], [x + SEAT_W, 27], [x, 27]], 6, 8.5, SEAT, { top: 0.22, side: -0.28 });
  }
  // Seat cushions, deep towards the back rest.
  for (let i = 0; i < 6; i++) {
    const x = -HALF + i * (SEAT_W + SEAT_GAP);
    g += prismS([[x, 27], [x + SEAT_W, 27], [x + SEAT_W, 31], [x, 31]], 0, 8, shadeC(SEAT, 0.08), { top: 0.3, side: -0.3 });
  }
  // Foot rest (far side first).
  g += prismS([[-HALF, 44], [HALF, 44], [HALF, 46], [-HALF, 46]], 0, 3, STEEL);
  if (skier) g += `<g transform="translate(${-HALF + 7} 41) scale(.95)">${skier}</g>`;
  // Side frames and the safety bar in front of everything.
  for (const x of [-HALF - 2, HALF + 2]) g += prismS(rectS([x, 12], [x, 46], 2) as Pt[], 0, 2, shadeC(STEEL, 0.08));
  g += lineS([-HALF - 2, 36], [HALF + 2, 36], shadeC(STEEL, 0.15), 1.6);
  return `<g transform="translate(0 ${HANG})">${g}</g>`;
}

/** A pylon: a tall tapered post with a cross arm, three tones; top at (0, 0). */
function pylon(): string {
  return (
    prismS([[-3, 0], [3, 0], [5, 150], [-5, 150]], 0, 5, '#7A8296') +
    prismS([[-16, -2], [16, -2], [16, 3], [-16, 3]], 0, 8, '#6B7386') +
    prismS([[-2, -6], [2, -6], [2, -2], [-2, -2]], 0, 3, '#59606F')
  );
}

// Perspective of the line: the main chair hangs at A, the cable climbs towards the
// top station at V, near the summit; things along it shrink and fade.
const A: Pt = [96, 108];
const V: Pt = [186, 62];
const K = 1.55; // scale of the main chair
const along = (u: number): Pt => [A[0] + (V[0] - A[0]) * u, A[1] + (V[1] - A[1]) * u];
const sizeAt = (u: number) => K * Math.pow(1 - u, 1.7);
const f2 = (n: number) => n.toFixed(2);

/** One frame (t in seconds); `still` = the scene for "Reduce motion". */
export function chairlift3d(t: number, still = false): string {
  const swing = still ? 0 : Math.sin(t * 2.1) * 2.6; // degrees
  const kick = still ? 0 : Math.sin(t * 3.4);
  const look = still ? 0 : Math.sin(t * 0.9);
  const s = POSE.sit as unknown as Record<string, Pt>;
  const P = {
    ...POSE.sit,
    kf: [s.kf[0] + kick * 0.6, s.kf[1]],
    ff: [s.ff[0] + kick * 2.6, s.ff[1] - Math.max(0, kick) * 1.4],
    kb: [s.kb[0] - kick * 0.5, s.kb[1]],
    fb: [s.fb[0] - kick * 2, s.fb[1] - Math.max(0, -kick) * 1.2],
    // Looking around: shoulders and head turn a little back and forth.
    sh: [s.sh[0] + look * 1.8, s.sh[1]],
  };

  // Empty chairs climbing away along the cable (the lift is running), far ones first.
  const N = 5;
  const run = still ? 0.4 : (t * 0.06) % 1;
  const far = [...Array(N).keys()]
    .map((i) => 0.3 + ((run + i) / N) * 0.68)
    .sort((a, b) => b - a)
    .map((u) => {
      const [x, y] = along(u);
      const k = sizeAt(u);
      // Fade in at the near end (they come out from behind the main chair) and out at the top.
      const o = Math.min(1, (u - 0.3) / 0.08) * (1 - u * 0.6);
      return `<g transform="translate(${f2(x)} ${f2(y)}) scale(${f2(k * 100 / 100)}) rotate(${f2(Math.sin(t * 2 + u * 9) * 2)})" opacity="${f2(o)}">${chair(null)}</g>`;
    });
  // Pylons along the line, smaller further away.
  const pylons = [0.42, 0.78]
    .sort((a, b) => b - a)
    .map((u) => {
      const [x, y] = along(u);
      const k = sizeAt(u);
      return `<g transform="translate(${f2(x)} ${f2(y - 1 * k)}) scale(${f2(k)})" opacity="${f2(1 - u * 0.55)}">${pylon()}</g>`;
    });
  const back = along(-1.6);
  const cable = `<path d="M${f2(back[0])} ${f2(back[1])} L${V[0]} ${V[1]}" stroke="#2D3048" stroke-width="1.2" stroke-linecap="round"/>`;
  const station = `<g transform="translate(${V[0]} ${V[1]})">${prismS([[-7, -6], [7, -6], [7, 4], [-7, 4]], 0, 6, '#8A5A3C')}${prismS([[-9, -9], [9, -9], [9, -6], [-9, -6]], 0, 7, '#C0392B', { top: 0.3 })}</g>`;
  const main = `<g transform="translate(${A[0]} ${A[1]}) rotate(${f2(swing)}) scale(${K})">${chair(sk({ P, f: 0 }))}</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 300" preserveAspectRatio="xMidYMid meet">${DEFS}
    <rect width="252" height="300" fill="url(#skyd)"/>
    <path d="M-10 170 L50 118 L90 140 L150 70 L188 56 L222 88 L262 110 V300 H-10Z" fill="url(#mt)"/>
    <path d="M188 56 L172 72 L180 74 L186 84 L194 74 L206 76Z M150 70 L138 84 L148 82 L154 92 L160 80Z" fill="#FBFCFE"/>
    <path d="M-10 200 Q80 170 150 150 Q210 136 262 142 V300 H-10Z" fill="url(#snowg)"/>
    ${tree(204, 150, 0.35)}${tree(214, 152, 0.3)}${tree(60, 196, 0.6)}${tree(18, 262, 1.1)}${tree(38, 276, 0.9)}${tree(232, 250, 1.2)}${tree(214, 270, 0.9)}
    ${station}${pylons.join('')}${cable}${far.join('')}${main}</svg>`;
}
