/**
 * Painted puppets for Rock Giant's three characters (28 November 2026, third pass). The giant, the Clockwork Colossus
 * and the dragon were drawn in code from parts and animated by moving the parts; these are the same parts painted with
 * fal flux-2-pro (generate_game_art.py, the rg-*-parts sheets) and cut out, one webp each in public/art/rockgiant/.
 * view.ts draws each painted part where and how its code part goes, so the animation is unchanged; the code drawing
 * stays as the fallback while the pictures load, if one is missing, and in node.
 *
 * The giant's skins (lava, ice, crystal, gold) are the painted stone recoloured once per skin and cached: the skin's
 * colour laid over the painting's light and shade, darker for the limbs on the far side.
 */
import type { Skin } from './skins.ts';
import { gameImage } from '../engine/assets.ts';

export const PUPPET_PARTS = {
  giant: ['trunk', 'head', 'fist', 'leg'],
  colossus: ['body', 'head', 'plate', 'leg', 'arm'],
  dragon: ['body', 'wing', 'head', 'tail'],
} as const;
export type Who = keyof typeof PUPPET_PARTS;

/**
 * Where things are on the painted pictures (fractions of each picture), read off the cut parts: the Colossus's clock
 * face on its chest, and the eye slit in its helmet.
 */
export const PAINTED = {
  clock: { x: 0.76, y: 0.48, r: 0.15 },
  slit: { x0: 0.63, x1: 0.93, y: 0.55 },
};

let imgs: Map<string, HTMLImageElement> | null = null;
let on = true;
/** Turn the painted puppets off (the code drawing then shows): the dev console's view.setPainted(false). */
export function setPainted(v: boolean) { on = v; }

/** Fetch every painted part now (the host's loading card waits for them). */
export function preloadPuppets() { load(); }
function load(): Map<string, HTMLImageElement> | null {
  if (imgs || typeof Image === 'undefined') return imgs;
  imgs = new Map();
  for (const who of Object.keys(PUPPET_PARTS) as Who[]) {
    for (const p of PUPPET_PARTS[who]) {
      const im = gameImage(`/art/rockgiant/${who}-${p}.webp`);
      if (im) imgs.set(`${who}-${p}`, im);
    }
  }
  return imgs;
}
const ok = (im: HTMLImageElement | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;

/** True when every part of a character has loaded: one is never drawn half painted and half in code. */
export function puppetReady(who: Who): boolean {
  if (!on) return false;
  const m = load();
  return !!m && PUPPET_PARTS[who].every((p) => ok(m.get(`${who}-${p}`)));
}

export type Tint = null | 'white' | 'dark' | { skin: Skin; back: boolean };
const cache = new Map<string, HTMLCanvasElement>();

/** A part, plain or recoloured (cached): null until it has loaded. */
export function part(who: Who, name: string, tint: Tint = null): CanvasImageSource | null {
  const m = load(), im = m?.get(`${who}-${name}`);
  if (!ok(im)) return null;
  if (!tint) return im;
  const key = `${who}-${name}:${typeof tint === 'string' ? tint : `${tint.skin.id}${tint.back ? '-back' : ''}`}`;
  let c = cache.get(key);
  if (c) return c;
  if (typeof document === 'undefined') return im;
  c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d')!;
  x.drawImage(im, 0, 0);
  if (tint === 'white') {
    // a hit's flash: the part lit white
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(0, 0, c.width, c.height);
  } else if (tint === 'dark') {
    x.globalCompositeOperation = 'multiply'; x.fillStyle = '#8a8a96'; x.fillRect(0, 0, c.width, c.height);
  } else if (typeof tint === 'object') {
    const s = tint.skin;
    // the painted stone is pale beside the town: the stone giant a shade darker, the others in their own colour
    if (s.id === 'stone') { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#c4bcb0'; x.fillRect(0, 0, c.width, c.height); }
    else {
      // the skin's colour over the painting's light and shade, then its own lightness (lava dark, ice pale)
      x.globalCompositeOperation = 'color'; x.fillStyle = s.base; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'multiply'; x.fillStyle = s.light; x.fillRect(0, 0, c.width, c.height);
    }
    if (tint.back) { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#9a948c'; x.fillRect(0, 0, c.width, c.height); }
  }
  // put the cut-out's edges back (the fills above cover the clear parts too)
  x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
  cache.set(key, c);
  return c;
}

const size = (src: CanvasImageSource) => {
  const s = src as { naturalWidth?: number; width: number; naturalHeight?: number; height: number };
  return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
};

/**
 * Draw a painted part in the place of a code part centred at (cx, cy), w by h: its own shape kept, scaled to cover
 * about `area` times the code part's area (a painted boulder's outline is softer than a code lump's).
 */
export function drawFit(ctx: CanvasRenderingContext2D, src: CanvasImageSource, cx: number, cy: number, w: number, h: number, area = 1.5) {
  const { w: iw, h: ih } = size(src);
  const k = Math.sqrt((w * h * area) / (iw * ih));
  ctx.drawImage(src, cx - (iw * k) / 2, cy - (ih * k) / 2, iw * k, ih * k);
}
/** Draw a part so its width is w, its top-left at (x, y); returns its height. */
export function drawWide(ctx: CanvasRenderingContext2D, src: CanvasImageSource, x: number, y: number, w: number): number {
  const { w: iw, h: ih } = size(src);
  const h = (ih / iw) * w;
  ctx.drawImage(src, x, y, w, h);
  return h;
}
