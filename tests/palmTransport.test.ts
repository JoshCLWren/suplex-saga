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
import { unit, sub, length, cross, dot, turn, inverse, times, about, type Vec } from '../src/data/moveFile/vec';
import { contactFlexion, transportPalmGoals } from '../tools/roster/palmTransport';

import { planPalmContact, applyPalmContact } from '../tools/roster/palmReach';
import { SoleSurface } from '../src/scenes/three/soleSurface';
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
  const hit = contactFlexion([1, -1, 0], down, (f) => (-20 - f) * 0.001);
  if (hit.status !== 'ok') throw Error(hit.reason);
  expect(hit.flexion).toBeCloseTo(-20, 3);
});

it('reaches the mat on the planted Darius candidate without moving support', async () => {
  const root = await parseGeometryGlb(readFileSync(REFEREE_ASSET.model));
  const rig = new Skeleton(T, root);
  const poser = new Poser(T, root, rig.holder);
  const base = REFEREE_POSES[REF.SLAP];
  const end = { ...base, legL: [[0.99, 0.22, 0.12], base.legL[1]], armR: [base.armR[0], [0.6, -0.8, 0.05]] } as const,
    start = REFEREE_POSES[REF.HAND_UP];
  const axis = () => unit(sub(rig.at('middle_01_r'), rig.at('hand_r')));
  const all: [T.SkinnedMesh, number][] = [];
  const knee: [T.SkinnedMesh, number][] = [];
  const vertices: [T.SkinnedMesh, number][] = [];
  root.traverse((m) => {
    if (!(m instanceof T.SkinnedMesh)) return;
    const { skinWeight: w, skinIndex: j, position: p } = m.geometry.attributes;
    const mask = m.skeleton.bones.map((b) => /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(b.name));
    for (let i = 0; i < p.count; i++) {
      all.push([m, i]);
      let kw = 0;
      for (let k = 0; k < 4; k++)
        if (m.skeleton.bones[j.getComponent(i, k)].name === 'calf_r') kw += w.getComponent(i, k);
      if (kw >= 0.5) knee.push([m, i]);
      let weight = 0;
      for (let k = 0; k < 4; k++) if (mask[j.getComponent(i, k)]) weight += w.getComponent(i, k);
      if (weight >= 0.5) vertices.push([m, i]);
    }
  });
  const v = new T.Vector3();
  const low = (list = vertices) =>
    list.reduce((y, [mesh, i]) => Math.min(y, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y), Infinity);
  // Native source-only candidate 7b31c40c, HAND_UP, 18–23, SLAP.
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

  poser.apply(poses[0]);
  const rise = -low(all);
  const joint = new T.Vector3(...rig.at('calf_r')),
    ankle = new T.Vector3(...rig.at('foot_r'));
  const proximal = knee.filter(([mesh, i]) => {
    const pt = mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    return pt.distanceTo(joint) <= pt.distanceTo(ankle);
  });
  const apply = (i: number, flexion = 0) => {
    poser.apply({ ...poses[i], lift: rise });
    const [forward, up, right] = path.goals[i];
    const h = {
      target: { kind: 'relaxed' as const },
      elbow: null,
      shape: 'open' as const,
      palm: { forward, up, right },
      articulation: { flexion, deviation: 0 },
    };
    articulateWrist(rig, 'r', h, h, 0, (v) => v);
  };
  const soles = new SoleSurface(root);
  const extension = -15;
  apply(7);
  expect(low()).toBeCloseTo(0.01725995, 6);
  expect(wristPalm(rig, 'r')[1]).toBeCloseTo(-0.687094, 5);
  expect(rig.at('hand_r')[1]).toBeCloseTo(0.1802585, 6);
  apply(7, -17);
  expect(planPalmContact(rig, 'r', low(), 0.25).status).toBe('unknown');
  apply(7, extension);
  expect(planPalmContact(rig, 'r', low(), 0.1).status).toBe('unknown');
  const contact = planPalmContact(rig, 'r', low(), 0.15);
  if (contact.status !== 'ok') throw Error(contact.reason);
  const original = rig.at('hand_r');
  expect(applyPalmContact(rig, contact, 1, () => -0.001).status).toBe('unknown');
  expect(length(sub(rig.at('hand_r'), original))).toBeLessThan(1e-6);
  const supports = ['pelvis', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
  const anchors = supports.map((n) => rig.at(n));
  let prev: Vec | undefined;
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0]) {
    const w = [0, 0, 0, 0, 0.1, 0.33, 0.67, 1][i];
    apply(i, extension * w);
    const plan = applyPalmContact(rig, contact, w, low);
    if (plan.status !== 'ok') throw Error(plan.reason);
    const n = wristPalm(rig, 'r');
    if (prev) expect(dot(prev, n)).toBeGreaterThan(Math.cos((21 * Math.PI) / 180));
    expect(n[1]).toBeLessThan(0);
    const hinge = readHinge(rig, 'right_elbow');
    expect(hinge.status).toBe('pass');
    if (hinge.status === 'pass') expect(hinge.current.flexionDegrees).toBeGreaterThan(5.99);
    const neutralAxis = turn(times(plan.lower, inverse(plan.hand)), axis());
    const neutralPalm = turn(times(plan.lower, inverse(plan.hand)), n);
    const deviation = (Math.asin(dot(axis(), unit(cross(neutralAxis, neutralPalm)))) * 180) / Math.PI;
    expect(deviation).toBeGreaterThan(-30);
    expect(deviation).toBeLessThan(20);
    expect(Math.abs(plan.roll)).toBeLessThan(55);
    expect(plan.swing).toBeLessThan(42);
    const [x, y, z] = times(rig.turned('hand_r'), inverse(rig.turned('lowerarm_r')));
    const forearm = unit(sub(rig.at('hand_r'), rig.at('lowerarm_r')));
    expect(Math.abs(dot([x, y, z], forearm))).toBeLessThan(1e-6);
    supports.forEach((name, j) => expect(length(sub(rig.at(name), anchors[j]))).toBeLessThan(1e-6));
    expect(rig.at('pelvis')[1]).toBeCloseTo(0.50711387, 6);
    expect(soles.low('l')).toBeCloseTo(0, 6);
    expect(low(proximal)).toBeCloseTo(0.00150154, 6);
    if (i === 7) {
      expect(plan.gap).toBeGreaterThanOrEqual(0);
      expect(plan.gap).toBeLessThan(0.0001);
      expect(n[1]).toBeLessThan(-0.85);
      expect(low(all)).toBeCloseTo(0, 6);
    } else expect(plan.gap).toBeGreaterThan(0.1);
    prev = n;
  }
}, 30000);
