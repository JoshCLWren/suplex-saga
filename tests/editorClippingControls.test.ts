import { test, expect } from 'vitest';
import * as three from 'three';
import raw from './fixtures/legacy-grapple-ready.json';
import { readMove } from '../src/data/moveFile/check';
import { applyDetail } from '../tools/moves/editorHandPose';
import { rosterMeasurements } from '../src/scenes/three/fromFile/rosterMeasurements';
import { clipFrame } from '../tools/moves/editorClipping';
import type { Selection } from '../tools/moves/editorEdit';
import { referenceSkeleton } from '../tools/moves/referenceRig';

function selection() {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move,
    result = move.results[0],
    pose = result.poses[0];
  const s: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'attacker',
    sizes: ['small', 'huge'],
    pairingOnly: false,
    handle: 'hips',
  };
  return { move, pose, s };
}
test('shape edits retain every anchor; gaze is chest-relative and invalid input cannot replace a valid doc', () => {
  const { move, pose, s } = selection();
  const shaped = applyDetail(move, s, { kind: 'hand', hand: 'rightHand', shape: 'fist' });
  expect(shaped.results[0].poses[0].attacker).toEqual({
    ...pose.attacker,
    rightHand: { ...pose.attacker.rightHand, shape: 'fist' },
  });
  const eyed = applyDetail(move, { ...s, pairingOnly: true }, { kind: 'head', nod: -10, turn: 35 });
  expect(eyed.results).toEqual(move.results);
  expect(
    eyed.sizeOverrides.find(
      (o) => o.pose === pose.id && o.attackerSize === 'small' && o.defenderSize === 'huge' && o.who === 'attacker'
    )?.man.head
  ).toEqual({ nod: -10, turn: 35 });
  expect(() => applyDetail(move, s, { kind: 'head', nod: NaN, turn: 1 })).toThrow();
});
test('a skinned torso is measured while skinned costume and sparsely sampled parts use no extra thickness', () => {
  const man = referenceSkeleton();
  const geom = new three.BufferGeometry(),
    coords: number[] = [],
    weights: number[] = [],
    idx: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    coords.push(0.21 * Math.cos(a), 1.3, 0.21 * Math.sin(a));
    weights.push(1, 0, 0, 0);
    idx.push(0, 0, 0, 0);
  }
  geom.setAttribute('position', new three.Float32BufferAttribute(coords, 3));
  geom.setAttribute('skinIndex', new three.Uint16BufferAttribute(idx, 4));
  geom.setAttribute('skinWeight', new three.Float32BufferAttribute(weights, 4));
  const m = new three.SkinnedMesh(geom, new three.MeshBasicMaterial());
  m.name = 'Hero_Body';
  const b = new three.Bone();
  b.name = 'spine_03';
  m.add(b);
  m.bind(new three.Skeleton([b]));
  man.holder.add(m);
  man.holder.updateMatrixWorld(true);
  const measured = rosterMeasurements(man, three);
  expect(measured.measured).toBe(1);
  expect(measured.radii.chest).toBeCloseTo(0.21);
  m.name = 'cape';
  expect(rosterMeasurements(man, three).measured).toBe(0);
  const other = referenceSkeleton();
  const frame = clipFrame({ attacker: man, defender: other }, { attacker: measured.radii }, 'lift');
  expect(frame.shapes.some((p) => p.who === 'attacker' && p.part === 'chest')).toBe(true);
  expect(frame.warnings.every((p) => p.pose === 'lift')).toBe(true);
});
