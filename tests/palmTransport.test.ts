import { it, expect } from 'vitest';
import * as T from 'three';
import { readFileSync } from 'node:fs';
import { parseGeometryGlb } from '../tools/moves/physicalModel';
import { REFEREE_ASSET, REF } from '../src/data/refereeAsset';
import { REFEREE_POSES } from '../src/scenes/three/refereePoses';
import { Poser } from '../src/scenes/three/poser';
import { Skeleton } from '../src/scenes/three/fromFile/skeleton';
import { articulateWrist, wristPalm } from '../src/scenes/three/fromFile/wrist';
import { readHinge } from '../tools/moves/hingeReading';
import { add, unit, sub, length, cross, dot, turn, inverse, times, about, type Vec } from '../src/data/moveFile/vec';
import { contactFlexion, planArmRoll, transportPalmGoals } from '../tools/roster/palmTransport';

const down: Vec = [0, -1, 0];
it('matches a mirrored path through vertical and rejects unresolved contact and half turns', () => {
  const axes: Vec[] = [
    [0, 1, 0],
    [1, 1, 1],
    [1, 0, 1],
  ];
  const mirror = ([x, y, z]: Vec): Vec => [x, y, -z];
  const a = transportPalmGoals(axes, down),
    b = transportPalmGoals(axes.map(mirror), down);
  if (a.status !== 'ok' || b.status !== 'ok') throw Error('Missing goals');
  a.goals.forEach((g, i) => expect(length(sub(mirror(g), b.goals[i]))).toBeLessThan(1e-7));
  for (const path of [
    [],
    [[0, 0, 0]],
    [[NaN, 0, 0]],
    [[1e-7, -1, 0]],
    [
      [1, 0, 0],
      [-1, 0, 0],
    ],
    [
      [1, 0, 0],
      [-1, 0, 1e-6],
    ],
  ] as Vec[][])
    expect(transportPalmGoals(path, down).status).toBe('unknown');
  expect(contactFlexion([1, -1, 0], down, () => undefined).status).toBe('unknown');
});

it('checks posed Darius elbow frames, hand continuity, support and skin reach on the game endpoints', async () => {
  const root = await parseGeometryGlb(readFileSync(REFEREE_ASSET.model));
  const rig = new Skeleton(T, root);
  const poser = new Poser(T, root, rig.holder);
  const end = REFEREE_POSES[REF.SLAP],
    start = REFEREE_POSES[REF.HAND_UP];
  const axis = () => unit(sub(rig.at('middle_01_r'), rig.at('hand_r')));
  const vertices: [T.SkinnedMesh, number][] = [];
  root.traverse((m) => {
    if (!(m instanceof T.SkinnedMesh)) return;
    const { skinWeight: w, skinIndex: j, position: p } = m.geometry.attributes;
    const mask = m.skeleton.bones.map((b) => /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(b.name));
    for (let i = 0; i < p.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (mask[j.getComponent(i, k)]) weight += w.getComponent(i, k);
      if (weight >= 0.5) vertices.push([m, i]);
    }
  });
  const v = new T.Vector3();
  const low = () =>
    vertices.reduce(
      (y, [mesh, i]) => Math.min(y, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y),
      Infinity
    );
  // Control path between checked-in endpoints. No timing or runtime pose changes.
  const poses = Array.from({ length: 8 }, (_, i) => {
    const interp = (a: Vec, b: Vec) =>
      turn(about(cross(a, b), (((Math.acos(dot(unit(a), unit(b))) * 180) / Math.PI) * i) / 7), unit(a));
    return { ...end, armR: [interp(start.armR[0], end.armR[0]), interp(start.armR[1], end.armR[1])] as const };
  });
  const axes = poses.map((p) => {
    poser.apply(p);
    return axis();
  });
  const path = transportPalmGoals(axes, [0, -1, 0]);
  if (path.status !== 'ok') throw Error(path.reason);
  let prev: Vec | undefined;
  const apply = (i: number, flexion = 0) => {
    poser.apply(poses[i]);
    const anchors = ['pelvis', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'lowerarm_r', 'hand_r'];
    const before = anchors.map((n) => rig.at(n));
    const [forward, up, right] = path.goals[i];
    const h = {
      target: { kind: 'relaxed' as const },
      elbow: null,
      shape: 'open' as const,
      palm: { forward, up, right },
      articulation: { flexion, deviation: 0 },
    };
    articulateWrist(rig, 'r', h, h, 0, (v) => v);
    const plan = planArmRoll(rig, 'r');
    if (plan.status !== 'ok') throw Error(plan.reason);
    rig.setTurned('upperarm_r', plan.upper);
    rig.setTurned('lowerarm_r', plan.lower);
    rig.setTurned('hand_r', plan.hand);
    const [x, y, z] = times(rig.turned('hand_r'), inverse(rig.turned('lowerarm_r')));
    const forearm = unit(sub(rig.at('hand_r'), rig.at('lowerarm_r')));
    expect(Math.abs(dot([x, y, z], forearm))).toBeLessThan(1e-6);
    anchors.forEach((n, j) => expect(length(sub(before[j], rig.at(n)))).toBeLessThan(1e-6));
    expect(readHinge(rig, 'right_elbow').status).toBe('pass');
    if (!flexion) {
      expect(Math.abs(plan.roll)).toBeLessThan(23);
      expect(plan.swing).toBeLessThan(14);
    }
    return low();
  };
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0]) {
    const gap = apply(i);
    const after = wristPalm(rig, 'r');
    expect(dot(after, path.goals[i])).toBeCloseTo(1, 5);
    expect(after[1]).toBeLessThan(0);
    if (prev) expect(dot(prev, after)).toBeGreaterThan(Math.cos((24 * Math.PI) / 180));
    expect(gap).toBeGreaterThan(0);
    if (i === 7) {
      const wrist = new T.Vector3(...rig.at('hand_r'));
      const radius = vertices.reduce(
        (r, [mesh, j]) => Math.max(r, mesh.getVertexPosition(j, v).applyMatrix4(mesh.matrixWorld).distanceTo(wrist)),
        0
      );
      expect(wrist.y - radius).toBeGreaterThan(0.016);
    }
    prev = after;
  }
  // Main's wrist is too high even at neutral. A raised contact plane is a positive control only.
  expect(contactFlexion(axes[7], down, (f) => apply(7, f)).status).toBe('unknown');
  const control = contactFlexion(axes[7], down, (f) => apply(7, f) - 0.12);
  if (control.status !== 'ok') throw Error(control.reason);
  expect(apply(7, control.flexion)).toBeCloseTo(0.12, 5);
  expect(wristPalm(rig, 'r')[1]).toBeLessThan(-0.93);
  rig.turnBone('hand_r', about(unit(sub(rig.at('hand_r'), rig.at('lowerarm_r'))), 180));
  expect(planArmRoll(rig, 'r').status).toBe('unknown');
  rig.aim('lowerarm_r', 'hand_r', add(rig.at('lowerarm_r'), sub(rig.at('lowerarm_r'), rig.at('upperarm_r'))));
  expect(planArmRoll(rig, 'r').status).toBe('unknown');
}, 30000);
