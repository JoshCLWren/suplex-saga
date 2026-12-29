import type { Result } from '../../../data/moveFile/move';
import type { Men } from './pose';
import { handProp, placeProp, propThree, type Art } from './propArt';
import { propAt } from './propPose';

interface PropScene {
  add(node: Art['root']): void;
  remove(node: Art['root']): void;
}
/** Scene-owned resources for only the currently visible spans. Handles reverse scrub, replay and teardown. */
export function propLayer(api: unknown, scene: PropScene, label = 'file prop') {
  const three = propThree(api),
    props = new Map<string, Art>();
  const remove = (id: string, art: Art) => {
    scene.remove(art.root);
    art.dispose();
    props.delete(id);
  };
  return {
    draw(men: Men, result: Result, seconds: number) {
      const keep = new Set<string>();
      for (const p of result.props) {
        const frame = propAt(men, result, p, seconds);
        if (!frame) continue;
        const id = p.id + ':' + p.item;
        keep.add(id);
        let art = props.get(id);
        if (!art) {
          art = handProp(three, p.item);
          art.root.name = label + ' ' + p.item;
          props.set(id, art);
          scene.add(art.root);
        }
        placeProp(art, frame.grip, frame.points);
      }
      for (const [id, art] of props) if (!keep.has(id)) remove(id, art);
    },
    dispose() {
      for (const [id, art] of props) remove(id, art);
    },
  };
}
