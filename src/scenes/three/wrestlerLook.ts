// Paints a 3D wrestler from the game's look data: skin, gear and boots by body region, and the
// existing painted face and hair cards on the head.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { HairStyle, WrestlerAppearance } from '../../types';
import { faceIndex } from '../../systems/paperDoll';
import { STYLE, bodyMaterial, decalMaterial } from './style';

export interface LookArt {
  faces: HTMLImageElement;
  hair: HTMLImageElement;
}

const HAIR_CELL: Partial<Record<HairStyle, number>> = {
  mohawk: 0,
  mullet: 1,
  afro: 2,
  spiky: 3,
  slickback: 4,
  long: 5,
  buzz: 6,
  pompadour: 7,
  flattop: 8,
  cornrows: 9,
  manbun: 10,
};

const CELL = 384;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url;
  });
}

let art: Promise<LookArt> | null = null;

export function loadLookArt(): Promise<LookArt> {
  art ??= Promise.all([loadImage('assets/sprites/doll/faces.webp'), loadImage('assets/sprites/doll/hair.webp')]).then(
    ([faces, hair]) => ({ faces, hair })
  );
  return art;
}

function hexToRgb(hex: string): [number, number, number] {
  const s = hex.replace('#', '');
  const n = parseInt(s.length === 3 ? s.replace(/(.)/g, '$1$1') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The colour each body region wears for this wrestler. */
export function regionColor(region: number, look: WrestlerAppearance): string {
  const coveredTorso = look.torsoStyle === 'singlet' || look.torsoStyle === 'vest' || look.torsoStyle === 'jacket';
  const coveredLegs =
    look.legStyle === 'tights' ||
    look.legStyle === 'striped_tights' ||
    look.legStyle === 'pants' ||
    look.legStyle === 'camo_pants' ||
    look.legStyle === 'shorts';
  switch (region) {
    case 1:
      return coveredTorso ? look.primaryColor : look.skinTone;
    case 2:
      return look.primaryColor;
    case 3:
      if (look.torsoStyle === 'singlet') return look.skinTone;
      return coveredLegs ? look.primaryColor : look.skinTone;
    case 4:
      return look.bootColor;
    default:
      return look.skinTone;
  }
}

/** Recolours the body mesh in place by the region index stored in the second UV set. */
export function paintBody(THREE: any, mesh: any, look: WrestlerAppearance): void {
  mesh.geometry = mesh.geometry.clone();
  const geometry = mesh.geometry;
  const regions = geometry.attributes.uv1 ?? geometry.attributes.uv2;
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const region = regions ? Math.round(regions.getX(i) * 8) : 0;
    const [r, g, b] = hexToRgb(regionColor(region, look));
    colors[i * 3] = r / 255;
    colors[i * 3 + 1] = g / 255;
    colors[i * 3 + 2] = b / 255;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mesh.material = bodyMaterial(THREE);
  mesh.frustumCulled = false;
}

/** Draws one atlas cell on a canvas, tinted like the paper doll's painted layers. */
function tintedCell(
  img: HTMLImageElement,
  cell: number,
  columns: number,
  tint: string,
  normalize = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL;
  canvas.height = CELL;
  const ctx = canvas.getContext('2d')!;
  const sx = (cell % columns) * CELL;
  const sy = Math.floor(cell / columns) * CELL;
  ctx.drawImage(img, sx, sy, CELL, CELL, 0, 0, CELL, CELL);
  const [tr, tg, tb] = hexToRgb(tint);
  const pixels = ctx.getImageData(0, 0, CELL, CELL);
  const d = pixels.data;
  let ar = 0;
  let ag = 0;
  let ab = 0;
  let n = 0;
  if (normalize) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      ar += d[i];
      ag += d[i + 1];
      ab += d[i + 2];
      n++;
    }
  }
  const sr = normalize && n ? tr / Math.max(1, ar / n) : tr / 255;
  const sg = normalize && n ? tg / Math.max(1, ag / n) : tg / 255;
  const sb = normalize && n ? tb / Math.max(1, ab / n) : tb / 255;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = Math.min(255, d[i] * sr);
    d[i + 1] = Math.min(255, d[i + 1] * sg);
    d[i + 2] = Math.min(255, d[i + 2] * sb);
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function card(THREE: any, canvas: HTMLCanvasElement, size: number): any {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), decalMaterial(THREE, texture));
  mesh.renderOrder = 5;
  return mesh;
}

/** The painted face and hair cards that ride the head bone. */
export interface HeadArt {
  head: any;
  face: any;
  hair: any | null;
  forwardLocal: any;
}

/** Hangs the painted face and hair on the head bone; the stage keeps the cards facing the camera. */
export function addHeadArt(THREE: any, model: any, look: WrestlerAppearance, art: LookArt, scene: any): HeadArt | null {
  const head = model.getObjectByName('Head');
  if (!head) return null;
  model.updateMatrixWorld(true);
  model.traverse((o: any) => {
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });

  const faceCanvas = tintedCell(art.faces, faceIndex(look), 8, look.skinTone, true);
  const face = card(THREE, faceCanvas, STYLE.faceSize);
  face.renderOrder = 6;
  scene.add(face);

  let hair: any = null;
  const hairCell = HAIR_CELL[look.hairStyle];
  if (hairCell !== undefined) {
    const hairCanvas = tintedCell(art.hair, hairCell, 11, look.hairColor);
    hair = card(THREE, hairCanvas, STYLE.hairSize);
    hair.renderOrder = 7;
    scene.add(hair);
  }
  const quat = new THREE.Quaternion();
  head.getWorldQuaternion(quat);
  const forwardLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat.clone().invert());
  return { head, face, hair, forwardLocal };
}

/** Points the head cards at the camera, over the head bone's current animated position. */
export function placeHeadArt(art: HeadArt, THREE: any, headPos: any, headQuat: any): void {
  const forward = art.forwardLocal.clone().applyQuaternion(headQuat);
  const cx = headPos.x + forward.x * STYLE.faceUp * 0.7;
  const cy = headPos.y + forward.y * STYLE.faceUp * 0.7;
  const cz = headPos.z + forward.z * STYLE.faceUp * 0.7;
  art.face.position.set(cx, cy + STYLE.faceUp, cz + STYLE.faceForward);
  if (art.hair) art.hair.position.set(cx, cy + STYLE.hairUp, cz + STYLE.hairBack);
}
