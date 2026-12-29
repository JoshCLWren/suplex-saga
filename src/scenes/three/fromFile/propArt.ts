/** Existing editor prop meshes; the game now uses the same art and orientation. */
import type { Maths, Node } from './skeleton';
import { arc, type Vec } from '../../../data/moveFile/vec';
interface Resource {
  dispose(): void;
}
export interface Display extends Node {
  visible: boolean;
}
export interface PropThree extends Maths {
  BoxGeometry: new (w: number, h: number, d: number) => Resource;
  MeshBasicMaterial: new (options: {
    color: number;
    transparent?: boolean;
    opacity?: number;
    depthWrite?: boolean;
  }) => Resource;
  Mesh: new (geometry: Resource, material: Resource) => Display;
}
export function isPropThree(value: unknown): value is PropThree {
  return (
    typeof value === 'object' &&
    value !== null &&
    ['Group', 'Quaternion', 'BoxGeometry', 'MeshBasicMaterial', 'Mesh'].every(
      (k) => typeof Reflect.get(value, k) === 'function'
    )
  );
}
export function propThree(value: unknown): PropThree {
  if (!isPropThree(value)) throw new Error('Missing Three scene meshes');
  return value;
}
export interface Art {
  root: Display;
  dispose(): void;
}
export function pieces(three: PropThree) {
  const resources = new Set<Resource>();
  const holder = new three.Group();
  // Group.visible exists on every three Object3D (including ancestors of a skinned mesh).
  const visible = (n: Node): n is Display => 'visible' in n && typeof n.visible === 'boolean';
  if (!visible(holder)) throw new Error('Missing Three object visibility');
  const materials = new Map<string, Resource>();
  const box = (size: Vec, position: Vec, color: number, alpha = 1) => {
    const geom = new three.BoxGeometry(...size);
    const key = color + ':' + alpha;
    let mat = materials.get(key);
    if (!mat) {
      mat = new three.MeshBasicMaterial({ color, transparent: alpha < 1, opacity: alpha, depthWrite: alpha === 1 });
      materials.set(key, mat);
      resources.add(mat);
    }
    resources.add(geom);
    const mesh = new three.Mesh(geom, mat);
    mesh.position.set(...position);
    holder.add(mesh);
    return mesh;
  };
  return {
    root: holder,
    box,
    dispose: () => {
      for (const r of resources) r.dispose();
    },
  };
}
/** Existing low-poly prop art, shared between editor and match. Unknown objects use a grip-and-direction marker instead of guessing art. */
export function handProp(three: PropThree, item: string): Art {
  const art = pieces(three);
  if (/chair/.test(item)) {
    for (const x of [-0.18, 0.18]) art.box([0.028, 0.75, 0.03], [x, 0.32, 0], 0xafc6cf);
    art.box([0.39, 0.22, 0.04], [0, 0.58, 0], 0x657483);
    art.box([0.39, 0.27, 0.05], [0, 0.19, 0], 0x657483);
    art.box([0.39, 0.03, 0.03], [0, 0, 0], 0xafc6cf);
  } else if (/hammer|sledge/.test(item)) {
    art.box([0.042, 0.58, 0.042], [0, 0.25, 0], 0xb98253);
    art.box([0.25, 0.13, 0.12], [0, 0.54, 0], 0x99a5ab);
  } else if (/bat|cane|wood|pipe|kendo|stick|plank|2x4/.test(item)) {
    art.box([0.05, 0.72, 0.05], [0, 0.3, 0], /pipe/.test(item) ? 0xaccaaf : 0xb98253);
  } else {
    art.box([0.1, 0.1, 0.1], [0, 0, 0], 0xf4cd8a);
    art.box([0.035, 0.32, 0.035], [0, 0.16, 0], 0xe2ae67);
  }
  return art;
}
export function placeProp(art: Art, grip: Vec, direction: Vec) {
  art.root.position.set(...grip);
  art.root.quaternion.set(...arc([0, 1, 0], direction));
}
