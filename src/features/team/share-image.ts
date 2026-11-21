// The team picture to share (SPEC 5b, A7 + D6 of 16/11): the sunset with the six
// skiers in their gates, the team photo, the name, the logo and the link. Drawn on a
// canvas in the browser. Vertical for stories (1080×1920), square for WhatsApp (1080×1080).

import { Asset } from 'expo-asset';

import { teamInitials } from '@/features/team-photo/initials';
import type { SkierOptions } from '@/grafica/index';
import { sharePoster } from '@/grafica/scenes';
import { SITE_HOST } from '@/constants/site';

export type ShareFormat = 'story' | 'square';

export interface ShareSkier {
  nation: string;
  gender: 'M' | 'F';
  captain: boolean;
}

export const SITE_URL = SITE_HOST;
const LOGO = require('../../../assets/images/icon.png');

const loadImage = (src: string, cors = false) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Part of the 252 × 542 scene each format shows, and where name, photo and link go (scene units). */
const LAYOUT: Record<ShareFormat, { h: number; view: { y: number; h: number }; nameY: number; photoY: number; photoR: number; linkY: number }> = {
  story: { h: 1920, view: { y: 60, h: 448 }, nameY: 178, photoY: 118, photoR: 26, linkY: 486 },
  square: { h: 1080, view: { y: 196, h: 252 }, nameY: 272, photoY: 219, photoR: 13, linkY: 438 },
};

/** Draws the picture and returns it as a PNG blob (web only). */
export async function teamImage(format: ShareFormat, teamName: string, skiers: ShareSkier[], photoUrl: string | null): Promise<Blob> {
  const L = LAYOUT[format];
  const W = 1080;
  const H = L.h;
  const k = W / 252; // pixels per scene unit
  const y = (sceneY: number) => (sceneY - L.view.y) * k;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const options: SkierOptions[] = skiers.slice(0, 6).map((s) => ({ gender: s.gender, nation: s.nation, captain: s.captain }));
  const svg = sharePoster({ width: W, height: H, view: L.view, teamName, skiers: options, nameY: L.nameY, linkY: L.linkY, link: SITE_URL });
  ctx.drawImage(await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), 0, 0, W, H);

  // Team photo in a circle with a white ring, or the initials on sunset pink.
  const cx = W / 2;
  const cy = y(L.photoY);
  const r = L.photoR * k;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  let drawn = false;
  if (photoUrl) {
    try {
      ctx.drawImage(await loadImage(photoUrl, true), cx - r, cy - r, r * 2, r * 2);
      drawn = true;
    } catch {
      // The photo could not be read: the initials instead.
    }
  }
  if (!drawn) {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, '#C6729A');
    g.addColorStop(1, '#F4A487');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(r * 0.8)}px -apple-system, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(teamInitials(teamName), cx, cy + r * 0.04);
  }
  ctx.restore();

  // Logo next to the link, at the bottom on the snow.
  try {
    const logo = await loadImage(Asset.fromModule(LOGO).uri);
    const s = 18 * k;
    const lx = W / 2 - 62 * k;
    const ly = y(L.linkY) - s * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(lx, ly, s, s, s * 0.22);
    ctx.clip();
    ctx.drawImage(logo, lx, ly, s, s);
    ctx.restore();
  } catch {
    // Without the logo the link is still there.
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

/** Opens the share menu with the picture, or downloads it where sharing files is not possible. */
export async function shareTeamImage(
  format: ShareFormat,
  teamName: string,
  skiers: ShareSkier[],
  photoUrl: string | null,
  text: string,
): Promise<'shared' | 'downloaded'> {
  const blob = await teamImage(format, teamName, skiers, photoUrl);
  const file = new File([blob], `${teamName.replace(/[^\w-]+/g, '-').toLowerCase() || 'squadra'}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}
