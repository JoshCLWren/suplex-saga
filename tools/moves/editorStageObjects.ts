import { GYM } from '../../src/data/arenaFile/gym';
import { rgb } from '../../src/data/arenaFile/arena';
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
  const g = GYM.authoring.guide;
  art.box([wide + g.matExtra, g.matThickness, deep + g.matExtra], [cx, g.matY, cz], rgb(g.matColour));
  for (const x of [near, far])
    for (const z of [left, right])
      art.box([g.postWidth, postHeight, g.postWidth], [x, postHeight / 2, z], rgb(g.postColour));
  for (const y of rows) {
    for (const x of [near, far])
      art.box([g.ropeWidth, g.ropeWidth, deep], [x, y, cz], rgb(g.ropeColour), g.ropeOpacity);
    for (const z of [left, right])
      art.box([wide, g.ropeWidth, g.ropeWidth], [cx, y, z], rgb(g.ropeColour), g.ropeOpacity);
  }
  const post = art.box(
    [g.activePostWidth, postHeight, g.activePostWidth],
    [0, postHeight / 2, 0],
    rgb(g.postColour),
    g.activePostOpacity
  );
  // Pad's upper face is the authored foot contact plane.
  const pad = art.box(
    [g.pad.width, g.pad.height, g.pad.depth],
    [0, GYM.authoring.padTop - g.pad.height / 2, 0],
    rgb(g.pad.colour)
  );
  post.name = 'active corner post';
  pad.name = 'active top turnbuckle';
  function setCorner(category: Move['category']) {
    const corner = activeCorner(category);
    post.position.set(corner.post[0], corner.post[1] / 2, corner.post[2]);
    pad.position.set(corner.pad[0], corner.pad[1] - g.pad.height / 2, corner.pad[2]);
    post.visible = pad.visible = category === 'diving' || category === 'toprope';
  }
  return { ...art, setCorner };
}
