// FantaValanga logo, proposal 1 "Classica rifatta" (chosen by Luca on 16/11/2026):
// a snowball with skis, poles and the skier's head with the helmet, in the app's
// illustrated style. Ported as is from the logo proposals page (viewBox 0 0 100 100).
// logoSvg() returns the SVG markup; scripts/build-logo.mjs turns it into the icons.

let U = 0;
const uid = (p) => p + ++U;
const grad = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;

const PAL = {
  sky: [[0, '#1E5CB0'], [0.55, '#4F8FD8'], [1, '#BFDDF6']],
  rock: '#9AA6C2', rockSh: '#5F6C92', snow: '#FBFCFE', snowSh: '#B9C8E4', ground: '#FFFFFF', groundSh: '#D3DFF0', ballSh: '#BCCDE8', sun: '#FFF6D8',
};

function skyBg(P, sun = true) {
  const g = uid('g');
  return { d: grad(g, P.sky), b: `<rect width="100" height="100" fill="url(#${g})"/>` + (sun ? `<circle cx="82" cy="18" r="14" fill="${P.sun}" opacity=".25"/><circle cx="82" cy="18" r="6" fill="${P.sun}"/>` : '') };
}
function cloudF(x, y, w, c = '#fff', sh = '#CFE0F4') {
  const h = w * 0.3, n = 4;
  let g = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    g += `<circle cx="${x + (t - 0.5) * w * 0.85}" cy="${y - h * (0.3 + 0.6 * Math.sin(Math.PI * t)) + w * 0.12}" r="${w * 0.17}"/>`;
  }
  return `<g fill="${sh}" transform="translate(0 1.4)">${g}<rect x="${x - w / 2}" y="${y - 1}" width="${w}" height="${h * 0.3}" rx="${h * 0.15}"/></g><g fill="${c}">${g}<rect x="${x - w / 2}" y="${y - 1.6}" width="${w}" height="${h * 0.3}" rx="${h * 0.15}"/></g>`;
}
function rangeF(P, y = 64) {
  const pk = [[-4, y - 8], [14, y - 22], [24, y - 14], [40, y - 34], [52, y - 20], [66, y - 28], [80, y - 14], [96, y - 24], [106, y - 12]];
  let g = `<path d="M${pk.map((p) => p.join(' ')).join(' L')} V100 H-6Z" fill="${P.rock}"/>`;
  for (let i = 1; i < pk.length - 1; i++) {
    const [x, yy] = pk[i];
    if (yy > pk[i - 1][1] || yy > pk[i + 1][1]) continue;
    const [vx, vy] = pk[i + 1];
    g += `<path d="M${x} ${yy} L${vx} ${vy} L${vx - 2} ${vy + 20} L${x + 1} ${yy + 26}Z" fill="${P.rockSh}" opacity=".85"/>`;
    const d = Math.min(10, (Math.max(pk[i - 1][1], vy) - yy) * 0.6);
    g += `<path d="M${x - d * 0.9} ${yy + d} L${x} ${yy} L${x + d * 0.8} ${yy + d * 0.9} L${x + d * 0.4} ${yy + d * 0.7} L${x + d * 0.1} ${yy + d * 1.2} L${x - d * 0.3} ${yy + d * 0.75}Z" fill="${P.snow}"/>
        <path d="M${x} ${yy} L${x + d * 0.8} ${yy + d * 0.9} L${x + d * 0.4} ${yy + d * 0.7} L${x + d * 0.1} ${yy + d * 1.2}Z" fill="${P.snowSh}"/>`;
  }
  return g;
}
function snowball(cx, cy, r, P) {
  const lumps = [[-0.95, -0.15, 0.26], [-0.7, -0.72, 0.24], [0.05, -1, 0.22], [0.72, -0.72, 0.25], [0.98, 0.05, 0.24], [0.7, 0.72, 0.26], [-0.1, 0.98, 0.25], [-0.78, 0.62, 0.24]];
  const body = (k, dx, dy) => lumps.map(([a, b, q]) => `<circle cx="${cx + dx + a * r * 0.9 * k}" cy="${cy + dy + b * r * 0.9 * k}" r="${r * q * k}"/>`).join('') + `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r * k}"/>`;
  return {
    d: '',
    b: `<ellipse cx="${cx + r * 0.15}" cy="${cy + r * 1.12}" rx="${r * 1.1}" ry="${r * 0.2}" fill="${P.groundSh}"/>
    <g fill="${P.ballSh}" stroke="#9FB2D6" stroke-width=".7">${body(1, 0, 0)}</g><g fill="${P.ballSh}">${body(1, 0, 0)}</g>
    <g fill="${P.ground}">${body(0.86, -r * 0.1, -r * 0.12)}</g>
    ${[[-0.35, -0.05, 0.07], [0.12, 0.28, 0.06], [-0.05, -0.45, 0.05], [0.38, -0.25, 0.05], [-0.45, 0.35, 0.06]].map(([a, b, k]) => `<ellipse cx="${cx + a * r}" cy="${cy + b * r}" rx="${r * k * 1.6}" ry="${r * k * 0.8}" fill="${P.ballSh}" opacity=".7"/>`).join('')}
    <ellipse cx="${cx - r * 0.45}" cy="${cy - r * 0.5}" rx="${r * 0.18}" ry="${r * 0.1}" fill="#fff" transform="rotate(-35 ${cx - r * 0.45} ${cy - r * 0.5})"/>`,
  };
}
function skiF(x1, y1, x2, y2, c) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
  return `<path d="M${x1} ${y1} L${x2} ${y2} q${ux * 3 + nx * 1} ${uy * 3 + ny * 1} ${ux * 3.5 + nx * 3.6} ${uy * 3.5 + ny * 3.6}" stroke="${c}" stroke-width="4.6" stroke-linecap="round" fill="none"/>
    <path d="M${x1} ${y1} L${x2} ${y2}" stroke="#fff" stroke-width="1" opacity=".35" transform="translate(${-nx * 0.9} ${-ny * 0.9})"/>`;
}
function poleF(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#59606F" stroke-width="1.7" stroke-linecap="round"/><circle cx="${x2 - ux * 4.5}" cy="${y2 - uy * 4.5}" r="2.2" fill="none" stroke="#59606F" stroke-width="1.2"/>
    <path d="M${x1} ${y1} L${x1 + ux * 5} ${y1 + uy * 5}" stroke="#1D2230" stroke-width="3.2" stroke-linecap="round"/>`;
}
const LENS = ['#FFD15A', '#F08A1C', '#C0561A'];
function headF(cx, cy, r, snow) {
  const c = '#1F5FB4', L = LENS, lg = uid('lg');
  const st = `<path d="M${cx - r * 0.1} ${cy - r * 1.02} L${cx - r * 0.1} ${cy - r * 0.12}" stroke="#fff" stroke-width="${r * 0.16}" opacity=".9"/>`;
  return {
    d: `<linearGradient id="${lg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L[0]}"/><stop offset=".55" stop-color="${L[1]}"/><stop offset="1" stop-color="${L[2]}"/></linearGradient>`,
    b: `<g>
    <ellipse cx="${cx}" cy="${cy + r * 0.2}" rx="${r * 0.86}" ry="${r * 0.9}" fill="#F3CBAA"/>
    <path d="M${cx - r * 1.04} ${cy + r * 0.02} C${cx - r * 1.04} ${cy - r * 0.75} ${cx - r * 0.6} ${cy - r * 1.08} ${cx} ${cy - r * 1.08} C${cx + r * 0.6} ${cy - r * 1.08} ${cx + r * 1.04} ${cy - r * 0.75} ${cx + r * 1.04} ${cy + r * 0.02} L${cx + r * 1.04} ${cy + r * 0.22} L${cx - r * 1.04} ${cy + r * 0.22}Z" fill="${c}"/>
    <path d="M${cx + r * 0.25} ${cy - r * 1.06} C${cx + r * 0.75} ${cy - r * 0.95} ${cx + r * 1.04} ${cy - r * 0.55} ${cx + r * 1.04} ${cy + r * 0.02} L${cx + r * 1.04} ${cy + r * 0.22} L${cx + r * 0.5} ${cy + r * 0.22}Z" fill="#000" opacity=".16"/>
    ${st}
    <path d="M${cx - r * 0.72} ${cy - r * 0.62} C${cx - r * 0.55} ${cy - r * 0.88} ${cx - r * 0.32} ${cy - r * 0.96} ${cx - r * 0.18} ${cy - r * 0.98}" stroke="#fff" stroke-width="${r * 0.1}" opacity=".5" fill="none" stroke-linecap="round"/>
    <path d="M${cx - r * 1.06} ${cy + r * 0.06} H${cx + r * 1.06}" stroke="#1D2230" stroke-width="${r * 0.22}"/>
    <rect x="${cx - r * 0.66}" y="${cy - r * 0.12}" width="${r * 1.32}" height="${r * 0.62}" rx="${r * 0.24}" fill="#1D2230"/>
    <rect x="${cx - r * 0.56}" y="${cy - r * 0.04}" width="${r * 1.12}" height="${r * 0.46}" rx="${r * 0.18}" fill="url(#${lg})"/>
    <path d="M${cx - r * 0.44} ${cy + r * 0.32} L${cx - r * 0.18} ${cy} L${cx - r * 0.04} ${cy} L${cx - r * 0.3} ${cy + r * 0.32}Z" fill="#fff" opacity=".55"/>
    <path d="M${cx - r * 0.18} ${cy + r * 0.78} Q${cx} ${cy + r * 0.9} ${cx + r * 0.18} ${cy + r * 0.78}" stroke="#8A4A3A" stroke-width="${r * 0.08}" fill="none" stroke-linecap="round"/>
    ${[-0.95, -0.5, 0, 0.5, 0.95].map((k, i) => `<circle cx="${cx + k * r}" cy="${cy + r * (1.08 + (i % 2) * 0.1)}" r="${r * (0.42 + (i % 2) * 0.06)}" fill="${snow}"/>`).join('')}
   </g>`,
  };
}

/** The logo as an SVG document. `background: false` leaves out sky, sun, cloud, mountains and ground (for the Android foreground). */
export function logoSvg({ size = 1024, background = true } = {}) {
  U = 0;
  const P = PAL, bg = skyBg(P);
  const R = 24, bx = 48, by = 60;
  const B = snowball(bx, by, R, P);
  const H = headF(bx + 2, by - R * 0.9, 10.5, P.ground);
  let scene = '';
  scene += rangeF(P, 66);
  scene += cloudF(24, 24, 26, '#fff', '#CFE0F4');
  scene += `<path d="M-6 84 Q50 74 106 82 V106 H-6Z" fill="${P.ground}"/><path d="M-6 96 Q50 88 106 94 V106 H-6Z" fill="${P.groundSh}" opacity=".6"/>`;
  let back = '';
  back += skiF(bx + R * 1.05, by + R * 1.0, bx - R * 1.35, by - R * 0.75, '#E23B3B');
  back += skiF(bx - R * 1.05, by + R * 1.0, bx + R * 1.4, by - R * 0.7, '#1F5FB4');
  back += poleF(bx - R * 0.7, by + R * 0.1, bx - R * 1.55, by + R * 0.85);
  back += poleF(bx + R * 0.75, by + R * 0.15, bx + R * 1.6, by + R * 0.9);
  const body = background ? `${bg.b}${scene}${back}${B.b}${H.b}` : `${back}${B.b}${H.b}`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs>${bg.d}${B.d}${H.d}</defs>${body}</svg>`;
}

/**
 * The logo's pieces one by one, in its 100 × 100 frame (for animations that build it):
 * defs, background (sky, sun, cloud, mountains, ground), the two skis, the two poles,
 * the snowball and the head. Drawn in this order they make logoSvg().
 */
export function logoParts() {
  U = 0;
  const P = PAL, bg = skyBg(P);
  const R = 24, bx = 48, by = 60;
  const B = snowball(bx, by, R, P);
  const H = headF(bx + 2, by - R * 0.9, 10.5, P.ground);
  const scene = rangeF(P, 66) + cloudF(24, 24, 26, '#fff', '#CFE0F4') +
    `<path d="M-6 84 Q50 74 106 82 V106 H-6Z" fill="${P.ground}"/><path d="M-6 96 Q50 88 106 94 V106 H-6Z" fill="${P.groundSh}" opacity=".6"/>`;
  return {
    defs: bg.d + B.d + H.d,
    bg: bg.b + scene,
    skiRed: { svg: skiF(bx + R * 1.05, by + R * 1.0, bx - R * 1.35, by - R * 0.75, '#E23B3B'), at: [bx - R * 0.15, by + R * 0.12] },
    skiBlue: { svg: skiF(bx - R * 1.05, by + R * 1.0, bx + R * 1.4, by - R * 0.7, '#1F5FB4'), at: [bx + R * 0.18, by + R * 0.15] },
    poleL: { svg: poleF(bx - R * 0.7, by + R * 0.1, bx - R * 1.55, by + R * 0.85), at: [bx - R * 1.12, by + R * 0.48] },
    poleR: { svg: poleF(bx + R * 0.75, by + R * 0.15, bx + R * 1.6, by + R * 0.9), at: [bx + R * 1.18, by + R * 0.52] },
    ball: { svg: B.b, at: [bx, by] },
    head: { svg: H.b, at: [bx + 2, by - R * 0.9] },
    snowball: (cx, cy, r) => snowball(cx, cy, r, P).b,
  };
}
