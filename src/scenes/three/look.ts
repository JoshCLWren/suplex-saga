// Recolours the painted 3D wrestler's body and hair to match his saved look.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { WrestlerAppearance } from '../../types/appearance';

const MASK_URL = 'assets/3d/match/body_regions.png';
// Median skin and hair colours of the painted atlas, divided out before tinting.
const SKIN_REF = [219, 143, 99] as const;
const HAIR_REF = [112, 62, 32] as const;

// The four builds in tools/blender/proportions.py, as a scale on the painted average body.
const BUILD_SCALE: Record<string, readonly [number, number, number]> = {
  lean: [0.97, 1, 0.97],
  average: [1, 1, 1],
  heavyweight: [1.06, 1, 1.06],
  giant: [1.1, 1.08, 1.1],
};

type Rgb = readonly [number, number, number];

function hexRgb(hex: string): Rgb {
  const v = hex.replace('#', '');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

let maskImage: Promise<HTMLImageElement> | null = null;
function loadMask(): Promise<HTMLImageElement> {
  if (!maskImage) {
    maskImage = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('body region mask did not load'));
      img.src = MASK_URL;
    });
  }
  return maskImage;
}

function readPixels(source: CanvasImageSource, w: number, h: number): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

function toCanvas(data: ImageData, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.putImageData(data, 0, 0);
  return canvas;
}

function shade(d: Uint8ClampedArray, i: number, color: Rgb, light: number): void {
  const over = Math.max(0, light - 1) * 0.6;
  const lit = Math.min(1, light);
  for (let c = 0; c < 3; c++) {
    const base = Math.max(color[c], 34);
    d[i + c] = base * lit + (255 - base) * over;
  }
}

function recolourBody(
  image: CanvasImageSource,
  w: number,
  h: number,
  mask: ImageData,
  look: WrestlerAppearance
): HTMLCanvasElement {
  const src = readPixels(image, w, h);
  const d = src.data;
  const m = mask.data;
  const skin = hexRgb(look.skinTone);
  const primary = hexRgb(look.primaryColor);
  const secondary = hexRgb(look.secondaryColor);
  const boot = hexRgb(look.bootColor);
  for (let i = 0; i < d.length; i += 4) {
    const label = m[i];
    if (label === 0) continue;
    if (label === 64) {
      for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] * skin[c]) / SKIN_REF[c];
    } else if (label === 128) {
      shade(d, i, primary, d[i] / 212);
    } else if (label === 192) {
      shade(d, i, boot, d[i] / 205);
    } else if (label === 255) {
      shade(d, i, secondary, d[i] / 205);
    }
  }
  return toCanvas(src, w, h);
}

function recolourHair(image: CanvasImageSource, w: number, h: number, hairColor: string): HTMLCanvasElement {
  const src = readPixels(image, w, h);
  const d = src.data;
  const color = hexRgb(hairColor);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (g > r * 1.4 && g > b * 1.4) {
      d[i + 3] = 0;
    } else if (r + g + b > 30) {
      d[i] = (r * color[0]) / HAIR_REF[0];
      d[i + 1] = (g * color[1]) / HAIR_REF[1];
      d[i + 2] = (b * color[2]) / HAIR_REF[2];
    }
  }
  return toCanvas(src, w, h);
}

function tintedTexture(THREE: any, canvas: HTMLCanvasElement, from: any): any {
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = from.flipY;
  tex.colorSpace = from.colorSpace;
  tex.wrapS = from.wrapS;
  tex.wrapT = from.wrapT;
  tex.magFilter = from.magFilter;
  tex.minFilter = from.minFilter;
  tex.needsUpdate = true;
  return tex;
}

function replaceMaterial(obj: any, mat: any, clone: any): void {
  obj.material = Array.isArray(obj.material) ? obj.material.map((m: any) => (m === mat ? clone : m)) : clone;
}

/** Applies skin, gear colours, build and hair from a saved look to a cloned painted wrestler. */
export async function applyLook(THREE: any, root: any, look: WrestlerAppearance): Promise<void> {
  const scale = BUILD_SCALE[look.build] ?? BUILD_SCALE.average;
  root.scale.set(scale[0], scale[1], scale[2]);
  const maskImg = await loadMask();
  root.traverse((obj: any) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat?.map?.image) continue;
      const name: string = mat.name ?? '';
      const img = mat.map.image;
      const w: number = img.width || img.naturalWidth || 1024;
      const h: number = img.height || img.naturalHeight || 1024;
      if (name.includes('SuperHero_Male')) {
        const mask = readPixels(maskImg, w, h);
        const clone = mat.clone();
        clone.map = tintedTexture(THREE, recolourBody(img, w, h, mask, look), mat.map);
        clone.needsUpdate = true;
        replaceMaterial(obj, mat, clone);
      } else if (name.includes('Hair')) {
        if (look.hairStyle !== 'mohawk') {
          obj.visible = false;
          continue;
        }
        const clone = mat.clone();
        clone.map = tintedTexture(THREE, recolourHair(img, w, h, look.hairColor), mat.map);
        clone.transparent = true;
        clone.alphaTest = 0.5;
        clone.needsUpdate = true;
        replaceMaterial(obj, mat, clone);
      }
    }
  });
}
