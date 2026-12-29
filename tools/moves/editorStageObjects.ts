import type { Move } from '../../src/data/moveFile/move';
import type { Drawing } from './drawing.entry';
import type { Node } from '../../src/scenes/three/fromFile/skeleton';
import { activeCorner, ringLayout } from './editorStageData';
import { pieces, isPropThree, type PropThree } from '../../src/scenes/three/fromFile/propArt';
export { pieces, handProp, placeProp, type Art, type Display } from '../../src/scenes/three/fromFile/propArt';
export function stageThree(three: Drawing): Drawing & PropThree {
  if (!isPropThree(three)) throw new Error('Missing Three scene meshes');
  return three;
}
interface Resource {
  dispose(): void;
}
export function painted(node: Node, material: Resource) {
  node.traverse((n) => {
    if (n.isMesh && 'material' in n) n.material = material;
  });
}
export function ring(three: PropThree) {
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
