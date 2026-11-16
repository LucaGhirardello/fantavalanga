// "Nessuna lega" (SPEC 5b, E4) in true perspective: a small 3D scene projected with a
// pinhole camera, so the chair, the cable, the pylons with their sheave trains and the
// trees all share one vanishing point. The chair follows Luca's reference (16/11): a
// modern six-seat chair with blue and black bucket seats, headrests, a C-shaped hanger,
// a black roof frame, curved side frames and the smoked bubble raised behind the seats.
// The camera rides with the chair just in front of it: the world (pylons, trees) slides
// away down the valley while the lonely skier swings his legs and looks around.
// Proposal of 16/11/2026, to be approved by Luca before it replaces the flat one.

import { DEFS, shadeC, tree } from './engine';

type V3 = [number, number, number];
type V2 = [number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

// ---------- the world ----------
// The line climbs towards -z (the summit, behind the camera); downhill is +z.
const SLOPE = 0.26;
const DOWN: V3 = norm([0, -SLOPE, 1]); // along the cable, away from the camera
const UP: V3 = [0, 1, 0];
const BENCH: V3 = [1, 0, 0]; // along the bench, left to right of the rider
const FACE: V3 = [0, 0, -1]; // where the riders look (uphill)
const CABLE_H = 9; // cable height above the snow
const RETURN = 6; // the return line runs 6 m to the right
const lineAt = (s: number, b = 0): V3 => add(mul(DOWN, s), [b, 0, 0]);
const groundAt = (s: number, b: number): V3 => add(lineAt(s, b), [0, -CABLE_H, 0]);

// ---------- the camera ----------
const VW = 252;
const VH = 300;
const FOCAL = 300;
const CENTER: V3 = [0, -3.1, 0]; // middle of the main chair
const YAW = (34 * Math.PI) / 180;
const EYE: V3 = add(CENTER, mul(norm([-Math.sin(YAW), 0.1, -Math.cos(YAW)]), 8.4));
const LOOK: V3 = add(CENTER, [0, -0.2, 0]);
const CF = norm(sub(LOOK, EYE));
const CR = norm(cross(CF, UP));
const CU = cross(CR, CF);
const CX = VW * 0.4;
const CY = VH * 0.43;

const depth = (p: V3) => dot(sub(p, EYE), CF);
function proj(p: V3): V2 {
  const d = sub(p, EYE);
  const z = Math.max(0.05, dot(d, CF));
  return [CX + (FOCAL * dot(d, CR)) / z, CY - (FOCAL * dot(d, CU)) / z];
}
/** Screen size of `m` metres at the depth of `p`. */
const px = (p: V3, m: number) => (FOCAL * m) / Math.max(0.05, depth(p));

const LIGHT: V3 = norm([-0.5, 0.85, -0.6]);
/** Flat shading by the face normal, the normal turned towards the camera. */
function shade(col: string, a: V3, b: V3, c: V3, k = 0.34) {
  let n = norm(cross(sub(b, a), sub(c, a)));
  if (dot(n, sub(EYE, a)) < 0) n = mul(n, -1);
  return shadeC(col, (dot(n, LIGHT) - 0.35) * k);
}
function poly(pts: V3[], col: string, extra = '') {
  const d = pts.map(proj).map((q) => `${f1(q[0])} ${f1(q[1])}`).join(' L');
  return `<path d="M${d}Z" fill="${col}"${extra}/>`;
}
/** Keeps the part of a polygon at least `near` metres in front of the camera. */
function clip(pts: V3[], near = 0.5): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = depth(a) - near;
    const db = depth(b) - near;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push(add(a, mul(sub(b, a), da / (da - db))));
  }
  return out;
}
const face = (pts: V3[], col: string, k?: number) => poly(pts, shade(col, pts[0], pts[1], pts[2], k));
/** A tube along the points, its width shrinking with depth, with a thin highlight. */
function tube(pts: V3[], r: number, col = '#1F2229', shine = '#4B5262') {
  const P = pts.map(proj);
  const d = 'M' + P.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(' L');
  const w = px(pts[Math.floor(pts.length / 2)], r * 2);
  return (
    `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(Math.max(0.5, w))}" stroke-linecap="round" stroke-linejoin="round"/>` +
    (w > 1.6 ? `<path d="${d}" fill="none" stroke="${shine}" stroke-width="${f1(w * 0.3)}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${f1(-w * 0.18)} ${f1(-w * 0.18)})"/>` : '')
  );
}
/** Box from its 8 corners: only the faces turned to the camera. */
function box(o: V3, ax: V3, ay: V3, az: V3, col: string, k?: number) {
  const c = (i: number, j: number, l: number) => add(add(add(o, mul(ax, i)), mul(ay, j)), mul(az, l));
  const faces: V3[][] = [
    [c(0, 0, 0), c(1, 0, 0), c(1, 1, 0), c(0, 1, 0)],
    [c(0, 0, 1), c(0, 1, 1), c(1, 1, 1), c(1, 0, 1)],
    [c(0, 0, 0), c(0, 1, 0), c(0, 1, 1), c(0, 0, 1)],
    [c(1, 0, 0), c(1, 0, 1), c(1, 1, 1), c(1, 1, 0)],
    [c(0, 0, 0), c(0, 0, 1), c(1, 0, 1), c(1, 0, 0)],
    [c(0, 1, 0), c(1, 1, 0), c(1, 1, 1), c(0, 1, 1)],
  ];
  const mid = c(0.5, 0.5, 0.5);
  return faces
    .filter((f) => {
      const n = cross(sub(f[1], f[0]), sub(f[2], f[0]));
      const out = sub(add(f[0], f[2]), mul(mid, 2)); // from the centre to the face
      const nn = dot(n, out) < 0 ? mul(n, -1) : n;
      return dot(nn, sub(EYE, f[0])) > 0;
    })
    .map((f) => face(f, col, k))
    .join('');
}

// ---------- the chair ----------
const BLUE = '#2F6FE0';
const BLACK = '#24272E';
const SEATS = 6;
const PITCH = 0.7;
const HALF_W = 2.25;

/** The chair hanging from the grip at `g`, swung by `swing` radians around the bench. */
type At = (b: number, u: number, f: number) => V3;
function chair(g: V3, swing: number, rider: Rider | null) {
  const cs = Math.cos(swing);
  const sn = Math.sin(swing);
  // Local axes: b along the bench, u up, f towards where the riders look.
  const U: V3 = add(mul(UP, cs), mul(FACE, -sn));
  const F: V3 = add(mul(FACE, cs), mul(UP, sn));
  const at = (b: number, u: number, f: number): V3 => add(add(add(g, mul(BENCH, b)), mul(U, u)), mul(F, f));
  const curve = (b: number, uf: [number, number][]) => uf.map(([u, f]) => at(b, u, f));
  // Far away the small details vanish anyway: leave them out to keep each frame light.
  const near = depth(g) < 26;
  let back = '';
  let mid = '';
  let front = '';

  // Grip on the cable and the C-shaped hanger bulging backwards.
  back += box(at(-0.18, 0.12, -0.25), mul(BENCH, 0.36), mul(U, -0.3), mul(F, 0.5), '#3A3F4B');
  back += tube(curve(0, [[0, 0], [-0.4, -0.05], [-0.75, -0.35], [-1.15, -0.6], [-1.6, -0.55], [-1.95, -0.3], [-2.15, -0.05]]), 0.09);
  // Smoked bubble, raised: from the roof down behind the head rests.
  const shell: [number, number][] = [[-2.2, 0.5], [-2.22, -0.45], [-2.55, -0.78], [-3.0, -0.88], [-3.38, -0.8]];
  for (let i = 0; near && i < shell.length - 1; i++) {
    const [u0, f0] = shell[i];
    const [u1, f1_] = shell[i + 1];
    back += poly([at(-HALF_W - 0.1, u0, f0), at(HALF_W + 0.1, u0, f0), at(HALF_W + 0.1, u1, f1_), at(-HALF_W - 0.1, u1, f1_)], '#56698C', ' fill-opacity=".4"');
  }
  if (near) back += tube(curve(-HALF_W - 0.1, shell), 0.03, '#3A4252', '#3A4252') + tube(curve(HALF_W + 0.1, shell), 0.03, '#3A4252', '#3A4252');
  // Curved side frames (the back halves).
  const sideBack: [number, number][] = [[-2.2, -0.45], [-2.6, -0.82], [-3.15, -0.92], [-3.65, -0.72], [-3.98, -0.38]];
  back += tube(curve(-HALF_W - 0.17, sideBack), 0.06) + tube(curve(HALF_W + 0.17, sideBack), 0.06);
  // Roof frame, with the ribs of the raised safety bar.
  back += box(at(-HALF_W - 0.17, -2.14, -0.5), mul(BENCH, 2 * HALF_W + 0.34), mul(U, -0.12), mul(F, 1.0), BLACK);
  for (let i = 0; near && i < SEATS; i++) {
    const b = -HALF_W + 0.45 + i * PITCH * 1.0;
    back += tube([at(b, -2.12, -0.35), at(b - 0.05, -2.08, 0.55)], 0.03, '#2A2E37', '#596071');
  }

  // Black tub under the seats.
  mid += box(at(-HALF_W - 0.1, -3.8, -0.48), mul(BENCH, 2 * HALF_W + 0.2), mul(U, -0.26), mul(F, 1.02), BLACK);
  // Seats: back rests with head rests, then the cushions.
  for (let i = 0; i < SEATS; i++) {
    const c = -((SEATS - 1) / 2) * PITCH + i * PITCH;
    const w = 0.32;
    const bot = (b: number, s = 0): V3 => at(b, -3.68 + s * 0.74, -0.36 - s * 0.16);
    mid += face([bot(c - w), bot(c + w), bot(c + w, 1), bot(c - w, 1)], BLUE);
    if (!near) {
      mid += face([at(c - w, -3.68, -0.36), at(c + w, -3.68, -0.36), at(c + w, -3.68, 0.44), at(c - w, -3.68, 0.44)], BLUE);
      continue;
    }
    // Black insert, standing a little proud of the blue.
    const ins = (b: number, s: number): V3 => add(bot(b, s), mul(F, 0.02));
    mid += face([ins(c - 0.1, 0.1), ins(c + 0.1, 0.1), ins(c + 0.08, 0.84), ins(c - 0.08, 0.84)], BLACK, 0.5);
    // Head rest.
    const hr = (b: number, s: number): V3 => add(bot(b, s), mul(F, 0.05));
    mid += face([hr(c - 0.15, 0.95), hr(c + 0.15, 0.95), hr(c + 0.15, 1.13), hr(c - 0.15, 1.13)], BLACK, 0.5);
    // Cushion: top (blue with a black insert) and the front face.
    const top = (b: number, f: number): V3 => at(b, -3.68, f);
    mid += face([top(c - w, -0.36), top(c + w, -0.36), top(c + w, 0.44), top(c - w, 0.44)], BLUE);
    mid += face([top(c - 0.13, -0.3), top(c + 0.13, -0.3), top(c + 0.13, 0.34), top(c - 0.13, 0.34)].map((p) => add(p, mul(U, 0.01))), BLACK, 0.5);
    mid += face([top(c - w, 0.44), top(c + w, 0.44), at(c + w, -3.8, 0.47), at(c - w, -3.8, 0.47)], BLUE);
  }

  // Rider (the tails of the skis go under the tub), then the side wings and the
  // front halves of the side frames.
  if (rider) {
    const c = ((SEATS - 1) / 2) * PITCH - PITCH; // second seat from the left on screen, near the camera
    const r = riderSvg(at, U, F, c, rider);
    mid = r.under + mid + r.over;
  }
  const wing: [number, number][] = [[-4.06, -0.46], [-3.3, -0.55], [-3.12, -0.1], [-3.35, 0.4], [-3.75, 0.56], [-4.06, 0.5]];
  for (const s of [-1, 1]) {
    const b = s * (HALF_W + 0.12);
    front += face(curve(b, wing), BLACK, 0.6);
    front += tube(curve(s * (HALF_W + 0.17), [[-2.2, 0.45], [-2.55, 0.72], [-3.1, 0.8], [-3.6, 0.66]]), 0.06);
  }
  return back + mid + front;
}

// ---------- the rider, sitting square on the seat and facing where the chair goes ----------
type Rider = { kick: number; look: number };
const SUIT = '#8DB8F6';
const PANTS = '#2C3F72';
const STRIPE = '#BFD7FF';
const BEANIE = '#8FB5F2';
const BAND = '#F4F2EC';
const SKIN = '#F3CBAA';
const LENS = '#7FD8F2';
const DARK = '#2E3444';
const SKI = '#F2B640';

/** 2D convex hull (monotone chain), for the silhouettes of round things. */
function hull(P: V2[]): V2[] {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [];
  const up: V2[] = [];
  for (const q of p) {
    while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (const q of [...p].reverse()) {
    while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
const path2 = (P: V2[], col: string, extra = '') => `<path d="M${P.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(' L')}Z" fill="${col}"${extra}/>`;

/** A round blob: the silhouette of an ellipsoid with semi-axes ax, ay, az, plus a soft highlight. */
function blob(c: V3, ax: V3, ay: V3, az: V3, col: string) {
  const pts = (k: number, o: V3): V2[] => {
    const P: V2[] = [];
    for (let i = 1; i < 8; i++)
      for (let j = 0; j < 16; j++) {
        const th = (i / 8) * Math.PI;
        const ph = (j / 16) * Math.PI * 2;
        const v = add(add(mul(ax, Math.sin(th) * Math.cos(ph) * k), mul(ay, Math.cos(th) * k)), mul(az, Math.sin(th) * Math.sin(ph) * k));
        P.push(proj(add(add(c, o), v)));
      }
    P.push(proj(add(add(c, o), mul(ay, k))), proj(add(add(c, o), mul(ay, -k))));
    return hull(P);
  };
  const lit: V3 = add(mul(BENCH, -Math.hypot(...ax) * 0.18), mul(ay, 0.18));
  return path2(pts(1, [0, 0, 0]), shadeC(col, -0.12)) + path2(pts(0.72, lit), col) + path2(pts(0.32, mul(lit, 2.2)), shadeC(col, 0.22), ' opacity=".8"');
}

function riderSvg(at: At, U: V3, F: V3, c: number, { kick, look }: Rider) {
  const B = BENCH;
  const parts: { z: number; svg: string }[] = [];
  const push = (p: V3, svg: string) => parts.push({ z: depth(p), svg });
  /** A rounded limb from a to b, `r` thick: a tube with round ends and a highlight. */
  const limb = (a: V3, b: V3, r: number, col: string) => tube([a, b], r, shadeC(col, -0.06), shadeC(col, 0.12));
  const ball = (p: V3, r: number, col: string) => {
    const q = proj(p);
    return `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(px(p, r))}" fill="${col}"/>`;
  };
  let under = '';

  for (const sd of [-1, 1]) {
    const b = c + sd * 0.11;
    const swingLeg = kick * sd * 0.28; // the legs swing in turn
    const hip = at(b, -3.56, -0.12);
    const knee = at(b, -3.58, 0.38);
    const ankle = add(knee, add(mul(U, -0.44 * Math.cos(swingLeg)), mul(F, 0.44 * Math.sin(swingLeg) + 0.06)));
    push(add(hip, mul(F, 0.25)), limb(hip, knee, 0.11, PANTS));
    push(add(knee, mul(U, -0.2)), limb(knee, ankle, 0.095, PANTS));
    // Boot and ski: the ski runs straight ahead under the boot, tips slightly down.
    const fwd = norm(add(F, mul(U, -0.18 - swingLeg * 0.3)));
    const sole = add(ankle, mul(U, -0.17));
    const toe = add(sole, add(mul(fwd, 0.14), mul(U, 0.07)));
    push(add(ankle, mul(F, 0.05)), tube([add(ankle, mul(U, -0.04)), toe], 0.1, DARK, '#444B5C'));
    const tail = add(sole, mul(fwd, -0.7));
    const mid_ = add(sole, mul(fwd, 0.15));
    const tip = add(sole, mul(fwd, 1.0));
    const flat = (p: V3, q: V3) => {
      const side = mul(B, 0.045);
      return poly([sub(p, side), add(p, side), add(q, side), sub(q, side)], SKI) + tube([q, add(q, add(mul(fwd, 0.08), mul(U, 0.05)))], 0.04, SKI, SKI);
    };
    under += flat(tail, mid_);
    push(add(sole, mul(fwd, 0.55)), flat(mid_, tip));
  }
  // Torso leaning on the back rest: a rounded body with the stripe across the chest.
  const pelvis = at(c, -3.56, -0.2);
  const neck = at(c, -2.95, -0.36);
  const spine = sub(neck, pelvis);
  const tc = add(pelvis, mul(spine, 0.5));
  const front = norm(cross(B, spine)); // out of the chest
  const fr = dot(front, F) < 0 ? mul(front, -1) : front;
  push(at(c, -3.3, -0.3), blob(tc, mul(B, 0.25), mul(spine, 0.6), mul(fr, 0.18), SUIT));
  const band = [...Array(9).keys()].map((i) => {
    const t = -1.1 + (i / 8) * 2.2;
    return add(add(tc, mul(spine, 0.12)), add(mul(B, Math.sin(t) * 0.24), mul(fr, Math.cos(t) * 0.175)));
  });
  push(at(c, -3.3, -0.1), tube(band, 0.035, STRIPE, STRIPE));
  // Arms: from the shoulders down to the hands resting on the thighs.
  for (const sd of [-1, 1]) {
    const sh = add(at(c + sd * 0.22, -3.08, -0.3), mul(F, 0.02));
    const el = at(c + sd * 0.28, -3.38, -0.1);
    const hand = at(c + sd * 0.19, -3.46, 0.18);
    push(add(el, mul(F, 0.12)), tube([sh, el, hand], 0.09, shadeC(SUIT, -0.06), shadeC(SUIT, 0.12)) + ball(add(hand, mul(F, 0.05)), 0.08, DARK));
  }
  parts.sort((a, b) => b.z - a.z);

  // Head: a sphere, turned a little by `look`.
  const hc = at(c, -2.76, -0.31);
  const R = 0.17;
  const yaw = look * 0.45;
  const fwdH = norm(add(mul(F, Math.cos(yaw)), mul(B, Math.sin(yaw))));
  const sideH = cross(U, fwdH);
  const onHead = (lat: number, lon: number, r = R) =>
    add(hc, add(mul(U, Math.sin(lat) * r), mul(add(mul(fwdH, Math.cos(lon)), mul(sideH, Math.sin(lon))), Math.cos(lat) * r)));
  const ring = (lat0: number, lat1: number, r = R) => {
    const P: V2[] = [];
    for (let i = 0; i <= 4; i++) for (let j = 0; j < 20; j++) P.push(proj(onHead(lat0 + ((lat1 - lat0) * i) / 4, (j / 20) * Math.PI * 2, r)));
    return hull(P);
  };
  const H = proj(hc);
  let head = `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="${f1(px(hc, R))}" fill="${SKIN}"/>`;
  head += path2(ring(0.05, 0.42, R * 1.08), BAND);
  head += path2(ring(0.3, Math.PI / 2, R * 1.1), BEANIE);
  const pom = proj(onHead(Math.PI / 2, 0, R * 1.25));
  head += `<circle cx="${f1(pom[0])}" cy="${f1(pom[1])}" r="${f1(px(hc, 0.055))}" fill="#FFFFFF"/>`;
  // Goggles: a band wrapped on the front of the face, only the part turned to us.
  const toCam = (p: V3) => dot(sub(p, hc), sub(EYE, p)) > 0;
  const lons = [...Array(15).keys()].map((i) => -1.15 + (i / 14) * 2.3).filter((lon) => toCam(onHead(-0.05, lon, R * 1.04)));
  if (lons.length > 1) {
    const topE = lons.map((lon) => proj(onHead(0.02, lon, R * 1.04)));
    const botE = lons.map((lon) => proj(onHead(-0.27, lon, R * 1.04))).reverse();
    head += path2([...topE, ...botE], LENS, ` stroke="${DARK}" stroke-width="${f1(px(hc, 0.025))}" stroke-linejoin="round"`);
  }
  return { under, over: parts.map((p) => p.svg).join('') + head };
}

// ---------- pylon with its sheave trains ----------
function sheaveTrain(s: number, b: number) {
  const n = 6;
  const r = 0.3;
  const len = 4.2;
  const SIDES = depth(lineAt(s, b)) < 30 ? 14 : 8;
  let g = '';
  // A rocker beam along the cable at the height of the axles, the wheels hanging on it.
  const bar = (off: number) => {
    const a = add(lineAt(s - len / 2 - 0.2, b + off), [0, -r - 0.06, 0]);
    const c = add(lineAt(s + len / 2 + 0.2, b + off), [0, -r - 0.06, 0]);
    return face([a, c, add(c, [0, -0.16, 0]), add(a, [0, -0.16, 0])], '#4A5162', 0.5);
  };
  g += bar(0.16);
  for (let i = 0; i < n; i++) {
    const cs = s - len / 2 + (len * (i + 0.5)) / n;
    const c = add(lineAt(cs, b), [0, -r, 0]);
    const ring = (k: number) =>
      [...Array(SIDES).keys()].map((j) => {
        const a = (j / SIDES) * Math.PI * 2;
        return add(c, add(mul(DOWN, Math.cos(a) * r * k), mul(UP, Math.sin(a) * r * k)));
      });
    g += poly(ring(1), '#1D1F24') + (SIDES > 8 ? poly(ring(0.62), '#3B3F48') : '') + poly(ring(0.3), '#D9DEE7');
  }
  g += bar(-0.16);
  return g;
}
function pylon(s: number) {
  const foot = groundAt(s, RETURN / 2);
  const top = add(lineAt(s, RETURN / 2), [0, 1.5, 0]);
  const w0 = 0.42;
  const w1 = 0.26;
  let g = '';
  // Tapered column, two lit faces.
  const a = (w: number, base: V3): [V3, V3, V3] => [add(base, [-w, 0, -w]), add(base, [w, 0, -w]), add(base, [-w, 0, w])];
  const [b0, b1, b2] = a(w0, foot);
  const [t0, t1, t2] = a(w1, top);
  g += face([b0, b1, t1, t0], '#8A93A6') + face([b2, b0, t0, t2], '#8A93A6');
  // Cross arm over both lines, hangers down to the sheave trains.
  g += box(add(lineAt(s, -0.6), [0, 1.5, -0.25]), [RETURN + 1.2, 0, 0], [0, 0.4, 0], [0, 0, 0.5], '#6E778A');
  for (const b of [0, RETURN]) g += box(add(lineAt(s, b), [-0.08, 0.05, -0.08]), [0.16, 0, 0], [0, 1.45, 0], [0, 0, 0.16], '#59606F');
  return g + sheaveTrain(s, 0) + sheaveTrain(s, RETURN);
}

// ---------- the scene ----------
// A forest on both sides of the cleared lift corridor (fixed pseudo-random layout).
const TREES: [number, number, number][] = [...Array(44).keys()].map((i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const side = i % 2 ? 1 : -1;
  return [i * 2.75 + r(1) * 2, side > 0 ? RETURN + 5 + r(2) * 22 : -(6 + r(2) * 22), 0.75 + r(3) * 0.5];
});
const TREE_LOOP = 120;
const PYLON_GAP = 46;
const SPEED = 2.2; // m/s

/** One frame (t in seconds); `still` = the scene for "Reduce motion". */
export function chairlift3d(t: number, still = false): string {
  const T = still ? 0 : t;
  const run = T * SPEED;
  const items: { z: number; svg: string }[] = [];

  // Snow slope down to the valley, clipped to what is in front of the camera.
  const g = [groundAt(-30, -60), groundAt(-30, 60), groundAt(600, 400), groundAt(600, -400)];
  const ground = poly(clip(g), 'url(#snowg)');
  // Horizon (where level lines vanish) and the slope's own vanishing point.
  const hz = proj(add(EYE, mul([0, 0, 1], 1e4)))[1];

  // The groomed piste under the line: corduroy stripes running to the vanishing point.
  let piste = '';
  for (let b = -4.5; b <= RETURN + 4.5; b += 0.75) {
    const a = proj(groundAt(-6, b));
    const c = proj(groundAt(700, b));
    piste += `<path d="M${f1(a[0])} ${f1(a[1])} L${f1(c[0])} ${f1(c[1])}" stroke="#C9D6EA" stroke-width="${f1(px(groundAt(4, b), 0.08))}" opacity=".5"/>`;
  }
  // Soft shadows of the chairs on the snow, cast away from the sun.
  const drop = CABLE_H - 3.5;
  const sun: V3 = [(-LIGHT[0] / LIGHT[1]) * drop, 0, (-LIGHT[2] / LIGHT[1]) * drop];
  const shadow = (s: number, o: number) => {
    const ring = [...Array(18).keys()].map((j) => {
      const a = (j / 18) * Math.PI * 2;
      return add(add(groundAt(s, 0), sun), [Math.cos(a) * 2.5, 0, Math.sin(a) * 0.7]);
    });
    return poly(ring, '#8FA3C4', ` opacity="${f1(o)}"`);
  };
  piste += shadow(0, 0.3);
  for (let i = 1; i <= 9; i++) piste += shadow(i * 14, 0.3 - i * 0.025);

  // Trees, sliding away down the slope.
  for (const [s0, b, k] of TREES) {
    const s = ((s0 + run) % TREE_LOOP) - 4;
    const p = groundAt(s, b);
    if (depth(p) < 2) continue;
    const h = px(p, 8 * k); // a fir about 8 m tall
    const sc = h / 32;
    const [x, y] = proj(p);
    const o = Math.min(1, (TREE_LOOP - 4 - s) / 15);
    items.push({ z: depth(p), svg: `<g opacity="${f1(o)}">${tree(x - 10 * sc, y - 32 * sc, sc)}</g>` });
  }
  // Pylons, sliding away; the one just behind the chair fades in.
  for (let i = 0; i < 4; i++) {
    const s = ((i * PYLON_GAP + run + 15) % (PYLON_GAP * 4)) - 2;
    if (s < -1) continue;
    const o = Math.min(1, Math.max(0, (s - 1) / 6)) * Math.min(1, (PYLON_GAP * 4 - 2 - s) / 30);
    items.push({ z: depth(lineAt(s, RETURN / 2)), svg: `<g opacity="${f1(o)}">${pylon(s)}</g>` });
  }
  // Empty chairs further down the line, all swinging a little.
  for (let i = 1; i <= 9; i++) {
    const s = i * 14;
    const sw = still ? 0 : Math.sin(T * 1.7 + i * 1.3) * 0.03;
    items.push({ z: depth(add(lineAt(s), [0, -3, 0])), svg: `<g opacity="${f1(1 - i * 0.07)}">${chair(lineAt(s), sw, null)}</g>` });
    // On the return line the chairs go up the other way: just their silhouettes far away.
  }

  // The main chair with the rider.
  const swing = still ? 0 : Math.sin(T * 2.1) * 0.05;
  const kick = still ? 0 : Math.sin(T * 3.4);
  const look = still ? 0 : Math.sin(T * 0.9);
  const main = chair([0, 0, 0], swing, { kick, look });

  items.sort((a, b) => b.z - a.z);
  const cableFar = lineAt(900);
  const cableNear = lineAt(-12);
  const cables = [0, RETURN]
    .map((b) => {
      const a = proj(add(cableNear, [b, 0, 0]));
      const c = proj(add(cableFar, [b, 0, 0]));
      return `<path d="M${f1(a[0])} ${f1(a[1])} L${f1(c[0])} ${f1(c[1])}" stroke="#2D3048" stroke-width="1.1"/>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice">${DEFS}
    <rect width="${VW}" height="${VH}" fill="url(#skyd)"/>
    <path d="M-10 ${f1(hz + 6)} L30 ${f1(hz - 40)} L62 ${f1(hz - 22)} L104 ${f1(hz - 70)} L140 ${f1(hz - 34)} L178 ${f1(hz - 58)} L222 ${f1(hz - 26)} L262 ${f1(hz - 44)} V${VH} H-10Z" fill="url(#mt)"/>
    <path d="M104 ${f1(hz - 70)} L92 ${f1(hz - 54)} L101 ${f1(hz - 56)} L106 ${f1(hz - 46)} L113 ${f1(hz - 57)} L120 ${f1(hz - 52)}Z M178 ${f1(hz - 58)} L168 ${f1(hz - 46)} L176 ${f1(hz - 47)} L181 ${f1(hz - 40)} L187 ${f1(hz - 48)}Z" fill="#FBFCFE"/>
    ${ground}${piste}${items.map((i) => i.svg).join('')}${cables}${main}</svg>`;
}
