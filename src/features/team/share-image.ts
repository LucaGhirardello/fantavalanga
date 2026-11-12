// The team picture to share (SPEC 5b, D6), drawn on a canvas in the browser:
// the night scene with the six skiers in their gates, the team name, the logo and the link.
// Vertical for stories (1080x1920), square for WhatsApp (1080x1080).

import { Asset } from 'expo-asset';

import { APP_NAME } from '@/constants/strings';
import { NATION_SPRITES, BASE_SKIER } from '@/constants/pixel.generated';
import { drawNight, GATES, NIGHT } from '@/features/pixel/scenes';

export type ShareFormat = 'story' | 'square';

export interface ShareSkier {
  nation: string;
  captain: boolean;
  label: string;
}

export const SITE_URL = 'fantavalanga.expo.app';

const loadImage = (uri: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = uri;
  });

async function spriteImage(nation: string, captain: boolean) {
  const sprites = NATION_SPRITES[nation];
  const asset = Asset.fromModule(sprites ? (captain ? sprites.captain : sprites.skier) : BASE_SKIER);
  return loadImage(asset.uri);
}

/** Sets the pixel font at the given size, smaller if the text would be wider than maxWidth. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, size: number, maxWidth: number) {
  let px = size;
  for (;;) {
    ctx.font = `${px}px PressStart2P, monospace`;
    if (px <= 12 || ctx.measureText(text).width <= maxWidth) return;
    px -= 2;
  }
}

/** Draws the picture and returns it as a PNG blob (web only). */
export async function teamImage(format: ShareFormat, teamName: string, skiers: ShareSkier[]): Promise<Blob> {
  const W = 1080;
  const H = format === 'story' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  await document.fonts?.ready;

  // Whole-number zoom of the 74x157 scene. The square one shows the part from the
  // sky to the second row of names (scene rows 14-110), so the team name and the
  // link sit on the snow below the skiers instead of over them.
  const s = format === 'story' ? Math.floor(Math.min(W / NIGHT.width, H / NIGHT.height)) : 9;
  const ox = Math.floor((W - NIGHT.width * s) / 2);
  const oy = format === 'story' ? Math.floor((H - NIGHT.height * s) / 2) : 860 - 110 * s;
  const sceneW = NIGHT.width * s;
  ctx.fillStyle = '#0b1430';
  ctx.fillRect(0, 0, W, H);
  drawNight((c, x, y, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x * s, oy + y * s, w * s, h * s);
  });

  // Skiers: sprite frame 0, zoomed by a whole number, feet on the gate line.
  const zoom = Math.max(1, Math.round(s / 4));
  for (let i = 0; i < Math.min(6, skiers.length); i++) {
    const sk = skiers[i];
    const [cx, cy] = GATES[i];
    const img = await spriteImage(sk.nation, sk.captain);
    const w = 44 * zoom;
    const h = 56 * zoom;
    const x = ox + cx * s - w / 2;
    const y = oy + (cy + 20) * s - h;
    ctx.drawImage(img, 0, 0, 44, 56, x, y, w, h);
    ctx.font = `${Math.round(s * 1.6)}px PressStart2P, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0E2240';
    ctx.fillText(sk.label, ox + cx * s, oy + (cy + 26) * s);
    if (sk.captain) {
      const b = Math.round(s * 3);
      ctx.fillStyle = '#0E2240';
      ctx.fillRect(x + w - b, y - b / 3, b, b);
      ctx.fillStyle = '#F2C14E';
      ctx.fillRect(x + w - b + 3, y - b / 3 + 3, b - 6, b - 6);
      ctx.fillStyle = '#0E2240';
      ctx.font = `${Math.round(b * 0.6)}px PressStart2P, monospace`;
      ctx.fillText('C', x + w - b / 2, y - b / 3 + b * 0.78);
    }
  }

  // Title on the sky, team name and link on the snow, always inside the scene.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  fitFont(ctx, APP_NAME.toUpperCase(), format === 'story' ? 44 : 36, sceneW - 48);
  ctx.fillText(APP_NAME.toUpperCase(), W / 2, format === 'story' ? oy + 20 * s : oy + 26 * s);
  ctx.fillStyle = '#0E2240';
  fitFont(ctx, teamName.toUpperCase(), 56, sceneW - 48);
  ctx.fillText(teamName.toUpperCase(), W / 2, format === 'story' ? oy + 125 * s : 965);
  ctx.fillStyle = '#2C4C8A';
  fitFont(ctx, SITE_URL, 28, sceneW - 48);
  ctx.fillText(SITE_URL, W / 2, format === 'story' ? oy + 140 * s : 1035);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

/** Opens the share menu with the picture, or downloads it where sharing files is not possible. */
export async function shareTeamImage(format: ShareFormat, teamName: string, skiers: ShareSkier[], text: string): Promise<'shared' | 'downloaded'> {
  const blob = await teamImage(format, teamName, skiers);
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
