import * as THREE from 'three';
import { REF, REF_COUNT_ARC } from '../../src/data/refereeAsset';
import type { Pose } from '../../src/scenes/three/poses';
import type { Poser } from '../../src/scenes/three/poser';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { articulateWrist, wristPalm } from '../../src/scenes/three/fromFile/wrist';
import { SoleSurface } from '../../src/scenes/three/soleSurface';
import { dot, length, sub, unit, type Vec } from '../../src/data/moveFile/vec';
import { planPalmContact, applyPalmContact } from './palmReach';
import { transportPalmGoals } from './palmTransport';
import { readHinge } from '../moves/hingeReading';

export const COUNT_FRAMES: readonly number[] = [REF.HAND_UP, ...REF_COUNT_ARC, REF.SLAP];
const contactWeights = [0, 0, 0, 0, 0.1, 0.33, 0.67, 1];
const extensionDegrees = -15;
const maxWristTravelMetres = 0.15;
type Vertex = [THREE.SkinnedMesh, number];

/** Bake the independently validated distal-hand contact on the actual planted
 * Darius rig. Freeze support from the original HAND_UP skin plane; do not
 * reground on the moving hand. The measured elbow/wrist limits are guards. */
export function refereeCountBake(root: THREE.Object3D, rig: Skeleton, poser: Poser, atlas: Map<number, Pose>) {
  const all: Vertex[] = [],
    knee: Vertex[] = [],
    hand: Vertex[] = [],
    palm: Vertex[] = [];
  root.traverse((m) => {
    if (!(m instanceof THREE.SkinnedMesh)) return;
    const { skinWeight: w, skinIndex: j, position: p } = m.geometry.attributes;
    const mask = m.skeleton.bones.map((b) => /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(b.name));
    for (let i = 0; i < p.count; i++) {
      all.push([m, i]);
      let kw = 0,
        hw = 0,
        pw = 0;
      for (let k = 0; k < 4; k++) {
        const bone = j.getComponent(i, k);
        if (m.skeleton.bones[bone].name === 'calf_r') kw += w.getComponent(i, k);
        if (m.skeleton.bones[bone].name === 'hand_r') pw += w.getComponent(i, k);
        if (mask[bone]) hw += w.getComponent(i, k);
      }
      if (kw >= 0.5) knee.push([m, i]);
      if (hw >= 0.5) hand.push([m, i]);
      if (pw >= 0.5) palm.push([m, i]);
    }
  });
  const v = new THREE.Vector3();
  const low = (list = hand) =>
    list.reduce((y, [mesh, i]) => Math.min(y, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y), Infinity);
  const axis = () => unit(sub(rig.at('middle_01_r'), rig.at('hand_r')));
  const poses = COUNT_FRAMES.map((f) => {
    const pose = atlas.get(f);
    if (!pose) throw Error('Missing count pose ' + f);
    return pose;
  });
  const axes = poses.map((p) => {
    poser.apply(p);
    return axis();
  });
  const path = transportPalmGoals(axes, [0, -1, 0]);
  if (path.status !== 'ok') throw Error(path.reason);
  poser.apply(poses[0]);
  const rise = -low(all);
  const joint = new THREE.Vector3(...rig.at('calf_r')),
    ankle = new THREE.Vector3(...rig.at('foot_r'));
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
    articulateWrist(rig, 'r', h, h, 0, (x) => x);
  };
  const last = poses.length - 1;
  apply(last, extensionDegrees);
  const contact = planPalmContact(rig, 'r', low(), maxWristTravelMetres);
  if (contact.status !== 'ok') throw Error(contact.reason);
  const supports = ['pelvis', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
  const anchors = supports.map((name) => rig.at(name));
  const soles = new SoleSurface(root);
  let prev: Vec | undefined;
  return (frame: number) => {
    const i = COUNT_FRAMES.indexOf(frame);
    if (i < 0) throw Error('Not a count frame');
    const weight = contactWeights[i];
    apply(i, extensionDegrees * weight);
    const result = applyPalmContact(rig, contact, weight, low);
    if (result.status !== 'ok') throw Error(result.reason);
    const normal = wristPalm(rig, 'r');
    const hinge = readHinge(rig, 'right_elbow');
    const rearKneeGap = low(proximal),
      frontSoleGap = soles.low('l');
    const supportError = Math.max(...supports.map((name, j) => length(sub(rig.at(name), anchors[j]))));
    const adjacentAngle = prev ? (Math.acos(Math.min(1, Math.max(-1, dot(prev, normal)))) * 180) / Math.PI : 0;
    if (
      hinge.status !== 'pass' ||
      adjacentAngle > 21 ||
      normal[1] >= 0 ||
      supportError > 1e-6 ||
      Math.abs(frontSoleGap) > 0.02 ||
      rearKneeGap > 0.02 ||
      rearKneeGap < -0.001
    )
      throw Error('Invalid count support or wrist path at ' + frame);
    prev = normal;
    return {
      frame,
      normal,
      adjacentAngle,
      handGap: result.gap,
      // This is a hand-bone-weighted skin sample, not broad palm-area proof.
      handBoneGap: low(palm),
      rearKneeGap,
      frontSoleGap,
      supportError,
      hipY: rig.at('pelvis')[1],
      wristY: rig.at('hand_r')[1],
      elbowFlexion: hinge.current.flexionDegrees,
      forearmRoll: result.roll,
      wristSwing: result.swing,
      wristShift: result.shift,
    };
  };
}
