import type { Move } from '../../src/data/moveFile/move';
import type { Drawing } from './drawing.entry';
import type { Node } from '../../src/scenes/three/fromFile/skeleton';
import { arc, type Vec } from '../../src/data/moveFile/vec';
import { activeCorner, ringLayout } from './editorStageData';

interface Resource {
  dispose(): void;
}
export interface Display extends Node {
  visible: boolean;
}
interface StageThree extends Drawing {
  BoxGeometry: new (w: number, h: number, d: number) => Resource;
  MeshBasicMaterial: new (options: {
    color: number;
    transparent?: boolean;
    opacity?: number;
    depthWrite?: boolean;
  }) => Resource;
  Mesh: new (geometry: Resource, material: Resource) => Display;
}
export function stageThree(three: Drawing): StageThree {
  const supports = (v: Drawing): v is StageThree =>
    ['BoxGeometry', 'MeshBasicMaterial', 'Mesh'].every((k) => typeof Reflect.get(v, k) === 'function');
  if (!supports(three)) throw new Error('Missing Three scene meshes');
  return three;
}
export function painted(node: Node, material: Resource) {
  node.traverse((n) => {
    if (n.isMesh && 'material' in n) n.material = material;
  });
}
export interface Art {
  root: Display;
  dispose(): void;
}
export function pieces(three: StageThree) {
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
export function ring(three: StageThree) {
  const art = pieces(three);
  const { near, far, left, right, rows, postHeight } = ringLayout();
  const cx = (near + far) / 2,
    cz = (left + right) / 2,
    wide = far - near,
    deep = right - left;
  art.box([wide + 0.22, 0.08, deep + 0.22], [cx, -0.045, cz], 0x394d61);
  for (const x of [near, far])
    for (const z of [left, right]) art.box([0.075, postHeight, 0.075], [x, postHeight / 2, z], 0x84909d);
  for (const y of rows) {
    for (const x of [near, far]) art.box([0.025, 0.025, deep], [x, y, cz], 0xebc18b, 0.45);
    for (const z of [left, right]) art.box([wide, 0.025, 0.025], [cx, y, z], 0xebc18b, 0.45);
  }
  const post = art.box([0.09, postHeight, 0.09], [0, postHeight / 2, 0], 0x84909d, 0.75);
  // Pad's upper face is the actual foot contact plane at y = 1.3.
  const pad = art.box([0.24, 0.14, 0.27], [0, 1.23, 0], 0xdca959);
  post.name = 'active corner post';
  pad.name = 'active top turnbuckle';
  function setCorner(category: Move['category']) {
    const corner = activeCorner(category);
    post.position.set(corner.post[0], corner.post[1] / 2, corner.post[2]);
    pad.position.set(corner.pad[0], corner.pad[1] - 0.07, corner.pad[2]);
    post.visible = pad.visible = category === 'diving' || category === 'toprope';
  }
  return { ...art, setCorner };
}
/** Readable low-poly stand-ins in the editor. Unknown objects use a grip-and-direction marker instead of guessing art. */
export function handProp(three: StageThree, item: string): Art {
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
