// Typed entry points to the drawing engine (SPEC 5b, illustrated style of 16/11/2026).
// Everything returns SVG markup; <Illustration> shows it on the web and on the phone.

import { DEFS, POSE, SUIT, SUIT_X, sk } from './engine';

export type Pose = 'stand' | 'ready' | 'tuck' | 'wobble' | 'flail' | 'sit';
export type PoseObject = Record<string, [number, number] | number>;

export interface SkierOptions {
  gender: 'M' | 'F';
  /** FIS nation code (e.g. "ITA"); none or unknown = the pastel blue (men) or pink (women). */
  nation?: string | null;
  captain?: boolean;
  pose?: Pose;
  /** A pose in between two (lerpPose), for smooth animations. */
  poseObject?: PoseObject;
  /** Ski tips crossing (0–1), for the fall of the welcome page. */
  cross?: number;
  /** An empty slot of the team (P9, 23/11): the skier in grey, men and women alike. */
  empty?: boolean;
}

/** Nations the engine has colours for (SUIT and SUIT_X), lower case. */
const KNOWN = new Set([...Object.keys(SUIT), ...Object.keys(SUIT_X)]);

// Women not chosen yet: a soft, clearly pink suit (Luca, 18/11: "rosa, non rosso"); the
// engine's own pastel woman has a raspberry helmet and shadows that read as red. Added as
// a pseudo-nation so the engine (identical to the reference page) is not touched.
const PINK = 'rosa';
(SUIT as Record<string, { suit: string; suit2: string; stripe: string[]; helmet: string }>)[PINK] = {
  suit: '#F7A3CC',
  suit2: '#EF8DBE',
  stripe: ['#FFE6F2'],
  helmet: '#F7A3CC',
};

// Germany's suit is black this season (P10, 23/11: "oggi è grigia"): darker base, so
// that the lit faces of the drawing stay dark too.
(SUIT as Record<string, { suit: string; suit2: string; stripe: string[]; helmet: string }>).ger = {
  suit: '#0D0D10',
  suit2: '#050507',
  stripe: ['#DD0000', '#FFCE00'],
  helmet: '#F2F4F8',
};

/**
 * Softer drawing (P8, 23/11: "linee un po' più morbide, meno spigolose"): every filled
 * shape gets a thin outline of its own colour with rounded corners.
 */
export function soften(svg: string): string {
  return svg.replace(/<path d="([^"]+)" fill="(#[0-9A-Fa-f]{3,8})"(\s*\/>)/g, '<path d="$1" fill="$2" stroke="$2" stroke-width=".55" stroke-linejoin="round"$3');
}

// P9 (prova del 23/11): before the choice the skiers are grey (only the skier, the slot
// keeps its sky and snow); women are told apart by the ponytail. The nation's colours come
// with the athlete.
const GREY = 'grigio';
(SUIT as Record<string, { suit: string; suit2: string; stripe: string[]; helmet: string }>)[GREY] = {
  suit: '#A3A9B4',
  suit2: '#868D9A',
  stripe: ['#D3D7DE'],
  helmet: '#B9BEC8',
};

export const hasSuit = (nation: string | null | undefined) => !!nation && KNOWN.has(nation.toLowerCase());

/** The skier as an SVG group: feet at (0, 0), facing right, about 60 units tall. */
export function skierGroup({ gender, nation, captain, pose = 'stand', poseObject, cross, empty }: SkierOptions): string {
  const n = empty ? GREY : hasSuit(nation) ? nation!.toLowerCase() : gender === 'F' ? PINK : undefined;
  // Women with the bigger ponytail, so they read as women at a glance (Luca, 18/11).
  return soften(sk({ pose, P: poseObject, n, f: gender === 'F' ? 1 : 0, cap: captain ? 1 : 0, cross, tail: gender === 'F' ? 1 : 0 }));
}

/** Shared definitions (gradients, fir tree symbol) every drawing may use. */
export const defs = DEFS;

/** A whole SVG document around some markup. */
export type Fit = 'meet' | 'slice' | 'bottom';

/** A whole SVG document around some markup. Fit: contain, cover, or contain stuck to the bottom. */
export function svgDoc(viewBox: string, inner: string, extra = '', fit: Fit = 'meet'): string {
  const ratio = fit === 'bottom' ? 'xMidYMax meet' : `xMidYMid ${fit}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="${ratio}" ${extra}>${DEFS}${inner}</svg>`;
}

/** The skier alone, standing in a box about 46 × 57 (the size of the reference files). */
export function skierSvg(o: SkierOptions): string {
  return svgDoc('-21 -54 47 57', skierGroup(o));
}

export { POSE };
