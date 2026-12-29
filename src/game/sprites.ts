import type { SpriteKey } from './types';

export const SPRITE_KEYS: SpriteKey[] = [
  'idle',
  'walk',
  'run',
  'dash',
  'skid',
  'jumpsquat',
  'jump',
  'fall_land',
  'crouch',
  'jab_combo',
  'ftilt',
  'uair',
  'dashatk',
  'hitstun',
  'tumble',
];

export interface FighterSpriteSet {
  player: Record<SpriteKey, HTMLCanvasElement>;
  bot: Record<SpriteKey, HTMLCanvasElement>;
  flash: Record<SpriteKey, HTMLCanvasElement>;
}

type Palette = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

// Palette 5-tone remap matching the uploaded sprite sheets' exact luminance steps
const PLAYER_PALETTE: Palette = [
  [8, 12, 22],     // outline
  [21, 36, 66],    // deep shadow
  [37, 68, 118],   // body midtone
  [78, 132, 206],  // rim highlight
  [164, 212, 255], // specular
];

const BOT_PALETTE: Palette = [
  [28, 7, 10],     // outline
  [92, 18, 28],    // deep shadow
  [166, 32, 46],   // body midtone
  [230, 74, 80],   // rim highlight
  [255, 168, 154], // specular
];

function remapSheet(img: HTMLImageElement, palette: Palette): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 768;
  canvas.height = img.naturalHeight || 96;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 16) continue;

    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    let color: [number, number, number];
    if (lum < 14) {
      color = palette[0];
    } else if (lum < 38) {
      color = palette[1];
    } else if (lum < 62) {
      color = palette[2];
    } else if (lum < 94) {
      color = palette[3];
    } else {
      color = palette[4];
    }

    d[i] = color[0];
    d[i + 1] = color[1];
    d[i + 2] = color[2];
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function buildFlashSheet(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 768;
  canvas.height = img.naturalHeight || 96;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 16) continue;
    d[i] = 255;
    d[i + 1] = 248;
    d[i + 2] = 228;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat sprite: ${src}`));
    img.src = src;
  });
}

export async function loadAllSprites(
  onProgress?: (progress: number) => void
): Promise<FighterSpriteSet> {
  const player = {} as Record<SpriteKey, HTMLCanvasElement>;
  const bot = {} as Record<SpriteKey, HTMLCanvasElement>;
  const flash = {} as Record<SpriteKey, HTMLCanvasElement>;

  let loaded = 0;
  const total = SPRITE_KEYS.length;

  await Promise.all(
    SPRITE_KEYS.map(async (key) => {
      const img = await loadImage(`/sprites/${key}.png`);
      player[key] = remapSheet(img, PLAYER_PALETTE);
      bot[key] = remapSheet(img, BOT_PALETTE);
      flash[key] = buildFlashSheet(img);
      loaded += 1;
      onProgress?.(loaded / total);
    })
  );

  return { player, bot, flash };
}
