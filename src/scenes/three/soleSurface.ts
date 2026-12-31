/** Actual skinned boot/foot surfaces, not ankle or toe joint height. */
import { SkinnedMesh, Vector3, type Object3D } from 'three';

type Side = 'l' | 'r';
type Boot = { mesh: SkinnedMesh; index: number; side: Side };

export class SoleSurface {
  private readonly vertices: Boot[] = [];
  private readonly vertex = new Vector3();

  constructor(root: Object3D) {
    root.traverseVisible((node) => {
      if (!(node instanceof SkinnedMesh)) return;
      const ids = node.geometry.getAttribute('skinIndex');
      const weight = node.geometry.getAttribute('skinWeight');
      if (!ids || !weight) return;
      const sides = node.skeleton.bones.map(({ name }) =>
        /^(foot|ball)_l$/.test(name) ? 'l' : /^(foot|ball)_r$/.test(name) ? 'r' : undefined
      );
      for (let index = 0; index < ids.count; index++) {
        const indices = [ids.getX(index), ids.getY(index), ids.getZ(index), ids.getW(index)];
        const weights = [weight.getX(index), weight.getY(index), weight.getZ(index), weight.getW(index)];
        for (const side of ['l', 'r'] as const) {
          if (indices.reduce((sum, id, i) => sum + (sides[id] === side ? weights[i] : 0), 0) >= 0.5)
            this.vertices.push({ mesh: node, index, side });
        }
      }
    });
  }

  low(side?: Side): number | undefined {
    let low = Infinity;
    for (const entry of this.vertices) {
      if (side && side !== entry.side) continue;
      const position = entry.mesh.getVertexPosition(entry.index, this.vertex).applyMatrix4(entry.mesh.matrixWorld);
      low = Math.min(low, position.y);
    }
    return Number.isFinite(low) ? low : undefined;
  }
}
