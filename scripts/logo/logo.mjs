// FantaValanga logo "La capriola con gli sci incrociati", version D (chosen by Luca on
// 11/12/2026; replaces "Classica rifatta" of 16/11): the skier tumbling round a snowball,
// skis crossed above, on night blue. Palette: night blue, ice blue, white. viewBox 0 0 100 100.
// logoSvg() returns the SVG markup; scripts/build-logo.mjs turns it into the icons.

const rad = (d) => (d * Math.PI) / 180;

function ski(cx, cy, ang, len, c, stripe, flip = 1) {
  const a = rad(ang), ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const x1 = cx - (ux * len) / 2, y1 = cy - (uy * len) / 2, x2 = cx + (ux * len) / 2, y2 = cy + (uy * len) / 2;
  const f = -flip;
  const tip = `q${ux * 3 + nx * f * 0.5} ${uy * 3 + ny * f * 0.5} ${ux * 3 + nx * f * 4} ${uy * 3 + ny * f * 4}`;
  return `<path d="M${x1} ${y1} L${x2} ${y2} ${tip}" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M${x1 + ux * 2} ${y1 + uy * 2} L${x2 - ux * 2} ${y2 - uy * 2}" stroke="${stripe}" stroke-width="1.1" stroke-linecap="round" opacity=".55" transform="translate(${nx * -1} ${ny * -1})"/>`;
}
function boot(x, y, ang, sk) {
  return `<g transform="translate(${x} ${y}) rotate(${ang})"><rect x="-3.6" y="-6.2" width="7.2" height="7" rx="1.8" fill="#1D2230"/><rect x="-3.6" y="-3.4" width="7.2" height="1.5" fill="${sk}"/></g>`;
}
function leg(x1, y1, x2, y2) {
  return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#2F6BD0" stroke-width="7.5" stroke-linecap="round"/>
  <path d="M${x1} ${y1} L${x2} ${y2}" stroke="#5B8FE6" stroke-width="2.2" stroke-linecap="round" transform="translate(-1.4 -1)" opacity=".8"/>`;
}
function ball(cx, cy, r) {
  const dots = [[0.35, -0.3, 0.09], [0.1, 0.4, 0.07], [0.5, 0.25, 0.06], [-0.15, 0.62, 0.06], [0.2, -0.62, 0.05]];
  return `<circle cx="${cx + 1}" cy="${cy + 1.5}" r="${r}" fill="#B9C8E2"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#C9D6EA"/>
  <circle cx="${cx - r * 0.08}" cy="${cy - r * 0.1}" r="${r * 0.9}" fill="#F1F5FB"/>
  ${dots.map(([a, b, k]) => `<ellipse cx="${cx + a * r}" cy="${cy + b * r}" rx="${r * k * 1.5}" ry="${r * k}" fill="#D2DCEC" transform="rotate(-25 ${cx + a * r} ${cy + b * r})"/>`).join('')}
  <ellipse cx="${cx - r * 0.4}" cy="${cy - r * 0.55}" rx="${r * 0.2}" ry="${r * 0.1}" fill="#fff" transform="rotate(-35 ${cx - r * 0.4} ${cy - r * 0.55})"/>`;
}
function head(cx, cy, r, ang) {
  const ribs = [-0.55, -0.28, 0, 0.28, 0.55]
    .map((k) => `<path d="M${k * r} ${-r * 0.35} Q${k * r * 1.1} ${-r * 0.8} ${k * r * 0.8} ${-r * 1.05}" stroke="#8FAEDF" stroke-width="${r * 0.08}" fill="none" stroke-linecap="round"/>`)
    .join('');
  return `<g transform="translate(${cx} ${cy}) rotate(${ang})">
   <ellipse cx="0" cy="${r * 0.22}" rx="${r * 0.88}" ry="${r * 0.86}" fill="#F3CBAA"/>
   <circle cx="${-r * 0.5}" cy="${r * 0.55}" r="${r * 0.16}" fill="#EE9C8A" opacity=".8"/>
   <circle cx="${r * 0.5}" cy="${r * 0.55}" r="${r * 0.16}" fill="#EE9C8A" opacity=".8"/>
   <ellipse cx="0" cy="${r * 0.72}" rx="${r * 0.13}" ry="${r * 0.17}" fill="#8A3F35"/>
   <path d="M${-r * 1.0} ${-r * 0.05} C${-r * 1.0} ${-r * 0.9} ${-r * 0.55} ${-r * 1.2} 0 ${-r * 1.2} C${r * 0.55} ${-r * 1.2} ${r * 1.0} ${-r * 0.9} ${r * 1.0} ${-r * 0.05}Z" fill="#B7CDF0"/>
   ${ribs}
   <circle cx="${r * 0.05}" cy="${-r * 1.28}" r="${r * 0.3}" fill="#fff"/>
   <rect x="${-r * 1.08}" y="${-r * 0.22}" width="${r * 2.16}" height="${r * 0.36}" rx="${r * 0.18}" fill="#E9EEF7"/>
   <rect x="${-r * 0.68}" y="${-r * 0.02}" width="${r * 1.36}" height="${r * 0.52}" rx="${r * 0.22}" fill="#1D2230"/>
   <rect x="${-r * 0.58}" y="${r * 0.06}" width="${r * 1.16}" height="${r * 0.36}" rx="${r * 0.16}" fill="#8FD3F4"/>
   <path d="M${-r * 0.42} ${r * 0.38} L${-r * 0.2} ${r * 0.08} L${-r * 0.06} ${r * 0.08} L${-r * 0.28} ${r * 0.38}Z" fill="#fff" opacity=".6"/>
  </g>`;
}
function arm(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const px = x2 + ux * 1.5, py = y2 + uy * 1.5;
  const pa = rad(160), pex = px + Math.cos(pa) * 14, pey = py + Math.sin(pa) * 14;
  return `<path d="M${px - Math.cos(pa) * 3} ${py - Math.sin(pa) * 3} L${pex} ${pey}" stroke="#9FB6DA" stroke-width="1.6" stroke-linecap="round"/>
   <circle cx="${pex + Math.cos(pa) * -3.5}" cy="${pey + Math.sin(pa) * -3.5}" r="2.4" fill="none" stroke="#9FB6DA" stroke-width="1.2"/>
   <path d="M${x1} ${y1} L${x2} ${y2}" stroke="#2F6BD0" stroke-width="7.5" stroke-linecap="round"/>
   <path d="M${x1} ${y1} L${x2} ${y2}" stroke="#5B8FE6" stroke-width="2.2" stroke-linecap="round" transform="translate(-0.6 -1.6)" opacity=".8"/>
   <circle cx="${px}" cy="${py}" r="3.8" fill="#1D2230"/>`;
}

const DEFS = `<radialGradient id="bgG" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#1C3A6B"/><stop offset="1" stop-color="#0E2240"/></radialGradient>`;
const STARS = [[14, 12, 1.1], [80, 9, 0.9], [90, 30, 1.2], [8, 44, 0.8], [92, 62, 1], [20, 88, 0.9], [72, 92, 1.1], [40, 8, 0.7]];
const FLAKES = [[78, 66, 2.2, 20], [84, 74, 1.5, -10], [74, 80, 1.8, 40], [30, 82, 1.4, 10]];

/**
 * The logo's pieces one by one, in its 100 × 100 frame (for animations that build it):
 * defs, background (night blue and stars), legs and skis, the snowball, the arm with the
 * pole, the head and the snow flakes. Drawn in this order they make logoSvg().
 * `at` is the centre of each piece (to scale or rotate it in place).
 */
export function logoParts({ skiA = '#8FD3F4', skiB = '#8FD3F4', stripe = '#fff' } = {}) {
  const bx = 47, by = 60, R = 22;
  const cxX = bx + 19, cyX = by - 28, aA = -38, aB = 218;
  const ua = [Math.cos(rad(aA)), Math.sin(rad(aA))], ub = [Math.cos(rad(aB)), Math.sin(rad(aB))];
  const bootA = [cxX - ua[0] * 6 - 1.5, cyX - ua[1] * 6 - 2], bootB = [cxX - ub[0] * 6 + 1.5, cyX - ub[1] * 6 - 2];
  return {
    defs: DEFS,
    bg: `<rect width="100" height="100" fill="url(#bgG)"/>` + STARS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8FA8D0" opacity=".7"/>`).join(''),
    legsSkis: {
      svg:
        leg(bx + 8, by - 12, bootA[0], bootA[1]) +
        leg(bx + 14, by - 6, bootB[0], bootB[1]) +
        ski(cxX, cyX, aA, 48, skiA, stripe, 1) +
        ski(cxX, cyX, aB, 48, skiB, stripe, -1) +
        boot(bootA[0], bootA[1] + 1.5, aA, skiA) +
        boot(bootB[0], bootB[1] + 1.5, aB - 180, skiB),
      at: [cxX, cyX],
    },
    ball: { svg: ball(bx, by, R), at: [bx, by] },
    arm: { svg: arm(bx - 12, by + 10, bx - 22, by + 15), at: [bx - 22, by + 15] },
    head: { svg: head(bx - 18, by - 10, 10.5, -32), at: [bx - 18, by - 10] },
    flakes: FLAKES.map(([x, y, w, a]) => `<rect x="${x}" y="${y}" width="${w}" height="${w * 0.8}" rx=".4" fill="#fff" transform="rotate(${a} ${x} ${y})"/>`).join(''),
  };
}

/** The logo as an SVG document. `background: false` leaves out the night blue and the stars. */
export function logoSvg({ size = 1024, background = true, ...colors } = {}) {
  const p = logoParts(colors);
  const body = (background ? p.bg : '') + p.legsSkis.svg + p.ball.svg + p.arm.svg + p.head.svg + p.flakes;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs>${background ? p.defs : ''}</defs>${body}</svg>`;
}
