import * as THREE from 'three';
import { expect, test } from 'vitest';
import raw from './fixtures/legacy-grapple-ready.json';
import { readMove } from '../src/data/moveFile/check';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { propLayer } from '../src/scenes/three/fromFile/propLayer';
import { propAt } from '../src/scenes/three/fromFile/propPose';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { mix, unit, turn } from '../src/data/moveFile/vec';
import type { Art } from '../src/scenes/three/fromFile/propArt';

test('match prop spans share the exact posed grip/angle, remove and dispose, and can rewind', () => {
  const parsed = readMove(raw);
  if (!parsed.ok) throw Error(parsed.problems.join(','));
  const move = structuredClone(parsed.move);
  for (const r of move.results) {
    const [a, b, c] = r.poses;
    const prop = {
      id: 'chair',
      item: 'chair',
      who: 'defender',
      hand: 'both',
      fromPose: b.id,
      toPose: c.id,
      angles: [
        { id: b.id, points: { forward: 1, up: 0, right: 0 } },
        { id: c.id, points: { forward: -1, up: 0, right: 0 } },
      ],
    } satisfies (typeof r.props)[number];
    r.props = [prop];
    const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() },
      stage = new THREE.Group();
    const remove = (art: Art['root']) => {
      if (!(art instanceof THREE.Group)) throw Error('missing group');
      stage.remove(art);
    };
    const add = (art: Art['root']) => {
      if (!(art instanceof THREE.Group)) throw Error('missing group');
      stage.add(art);
    };
    const motion = filePlayback(men, move, r),
      layer = propLayer(THREE, { add, remove });
    const draw = (seconds: number) => {
      motion.draw(seconds * 1000);
      layer.draw(men, r, seconds);
    };
    draw(a.seconds);
    expect(stage.children).toHaveLength(0);
    draw(b.seconds);
    const object = stage.children[0];
    expect(object).toBeDefined();
    expect(stage.children).toHaveLength(1);
    expect(object.position.toArray()).toEqual(
      mix(partAt(men.defender, 'left_hand', [0, 0, 0]), partAt(men.defender, 'right_hand', [0, 0, 0]), 0.5)
    );
    const disposed = new Set<THREE.BufferGeometry | THREE.Material>();
    const expected = new Set<THREE.BufferGeometry | THREE.Material>();
    object.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        expected.add(node.geometry);
        node.geometry.addEventListener('dispose', () => disposed.add(node.geometry));
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const mat of mats) {
          expected.add(mat);
          mat.addEventListener('dispose', () => disposed.add(mat));
        }
      }
    });
    for (const t of [(b.seconds + c.seconds) / 2, c.seconds]) {
      draw(t);
      expect(stage.children[0]).toBe(object);
      const posed = propAt(men, r, prop, t)!;
      expect(object.position.toArray()).toEqual(posed.grip);
      const q = object.quaternion;
      const axis = unit(turn([q.x, q.y, q.z, q.w], [0, 1, 0]));
      axis.forEach((v, i) => expect(v).toBeCloseTo(posed.points[i], 6));
    }
    draw(c.seconds + 0.001);
    expect(stage.children).toHaveLength(0);
    expect(disposed).toEqual(expected);
    draw(b.seconds);
    expect(stage.children).toHaveLength(1);
    expect(stage.children[0]).not.toBe(object);
    layer.dispose();
    expect(stage.children).toHaveLength(0);
    layer.dispose();
    expect(stage.children).toHaveLength(0);
  }
});
