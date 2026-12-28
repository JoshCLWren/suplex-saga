// Chooses the painted face texture for a wrestler and swaps it onto the 3D match model.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { WrestlerAppearance } from '../../types/appearance';
import { faceIndex } from '../../systems/paperDoll';

export const PAINTED_FACE_COUNT = 5;
export const FALLBACK_FACE = 0;
const FACE_DIR = 'assets/3d/match/faces';

/** Painted face 0-4 when his saved face has one; every other face falls back to face 00. */
export function paintedFace(look: WrestlerAppearance): number {
  const index = faceIndex(look);
  return index >= 0 && index < PAINTED_FACE_COUNT ? index : FALLBACK_FACE;
}

const cache = new Map<string, Promise<any>>();

function loadTexture(THREE: any, url: string): Promise<any> {
  let pending = cache.get(url);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      new THREE.TextureLoader().load(
        url,
        (tex: any) => {
          tex.flipY = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        () => reject(new Error(`face texture did not load: ${url}`))
      );
    });
    cache.set(url, pending);
  }
  return pending;
}

function swapMaterial(obj: any, match: string, map: any): void {
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
  let changed = false;
  const next = mats.map((mat: any) => {
    if (!mat?.name?.includes(match)) return mat;
    changed = true;
    const clone = mat.clone();
    clone.map = map;
    clone.needsUpdate = true;
    return clone;
  });
  if (!changed) return;
  obj.material = Array.isArray(obj.material) ? next : next[0];
}

/** Puts the painted face and eyes that match the saved look onto a cloned 3D wrestler. */
export async function applyFace(THREE: any, root: any, look: WrestlerAppearance): Promise<void> {
  const id = paintedFace(look);
  if (id === FALLBACK_FACE) return; // the GLB already carries face 00 as its default
  const tag = String(id).padStart(2, '0');
  const faceUrl = `${FACE_DIR}/face_${tag}.png`;
  const eyesUrl = `${FACE_DIR}/eyes_${tag}.png`;
  try {
    const [faceMap, eyesMap] = await Promise.all([loadTexture(THREE, faceUrl), loadTexture(THREE, eyesUrl)]);
    root.traverse((obj: any) => {
      if (!obj.isMesh) return;
      swapMaterial(obj, 'Face_paint', faceMap);
      swapMaterial(obj, 'Eyes_paint', eyesMap);
    });
  } catch (error) {
    console.warn('face texture missing, keeping the default face:', error);
  }
}
