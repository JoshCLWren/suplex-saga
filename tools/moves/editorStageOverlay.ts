import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton, type Node } from '../../src/scenes/three/fromFile/skeleton';
import type { Drawing } from './drawing.entry';
import { input, sel } from './editorDom';
import { neighbours, previousResult, propAt } from './editorStageData';
import { stageThree, ring, handProp, placeProp, pieces, painted, type Art } from './editorStageObjects';
type Scene = { add(node: unknown): void; remove(node: unknown): void };
export function overlays(
  drawing: Drawing,
  source: { add(node: unknown): void },
  clone: (v: unknown) => Node,
  a: unknown,
  d: unknown,
  redraw: () => void
) {
  const canRemove = (s: typeof source): s is Scene => 'remove' in s && typeof s.remove === 'function';
  if (!canRemove(source)) throw new Error('The editor scene does not support removal');
  const scene = source,
    three = stageThree(drawing),
    arena = ring(three);
  scene.add(arena.root);
  const props = new Map<string, Art>();
  function ghost(colour: number) {
    const group = pieces(three);
    const material = new three.MeshBasicMaterial({
      color: colour,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
    });
    const attacker = clone(a),
      defender = clone(d);
    painted(attacker, material);
    painted(defender, material);
    const men: Men = { attacker: new Skeleton(three, attacker), defender: new Skeleton(three, defender) };
    group.root.add(men.attacker.holder);
    group.root.add(men.defender.holder);
    scene.add(group.root);
    let last: { doc: Move; result: Result; time: number; sizes: string } | undefined;
    return {
      show(doc: Move, result: Result, time: number, s: [Size, Size]) {
        group.root.visible = true;
        if (last?.doc === doc && last.result === result && last.time === time && last.sizes === s.join()) return;
        poseAt(
          men,
          (t) => momentAt(doc, result, t, ...s),
          time,
          doc.category,
          result.poses.find((p) => p.id === result.impact?.pose)?.seconds
        );
        last = { doc, result, time, sizes: s.join() };
      },
      hide() {
        group.root.visible = false;
      },
      dispose() {
        scene.remove(group.root);
        group.dispose();
        material.dispose();
      },
    };
  }
  const ghosts = new Map<string, ReturnType<typeof ghost>>();
  const mode = sel('stage-ghosts'),
    ringSwitch = input('stage-ring');
  mode.onchange = redraw;
  ringSwitch.onchange = redraw;
  return {
    draw(men: Men, doc: Move, result: Result, time: number, sizes: [Size, Size], before: Move | undefined) {
      arena.root.visible = ringSwitch.checked;
      arena.setCorner(doc.category);
      const keep = new Set<string>();
      for (const p of result.props) {
        const frame = propAt(men, result, p, time);
        if (!frame) continue;
        const id = p.id + ':' + p.item;
        keep.add(id);
        let art = props.get(id);
        if (!art) {
          art = handProp(three, p.item);
          art.root.name = 'editor prop ' + p.item;
          props.set(id, art);
          scene.add(art.root);
        }
        placeProp(art, frame.grip, frame.points);
      }
      for (const [id, art] of props)
        if (!keep.has(id)) {
          scene.remove(art.root);
          art.dispose();
          props.delete(id);
        }
      for (const g of ghosts.values()) g.hide();
      function show(k: string, color: number, m: Move, r: Result, t: number | undefined) {
        if (t === undefined) return;
        let g = ghosts.get(k);
        if (!g) {
          g = ghost(color);
          ghosts.set(k, g);
        }
        g.show(m, r, t, sizes);
      }
      if (mode.value === 'keys') {
        const { before: b, after } = neighbours(result, time);
        show('before', 0x5fcde8, doc, result, b);
        show('after', 0xffb070, doc, result, after);
      } else if (mode.value === 'edit' && before) {
        const r = previousResult(before, doc, result);
        if (r) show('edit', 0xf097cc, before, r, time);
      }
    },
    dispose() {
      scene.remove(arena.root);
      arena.dispose();
      for (const a of props.values()) {
        scene.remove(a.root);
        a.dispose();
      }
      for (const g of ghosts.values()) g.dispose();
    },
  };
}
