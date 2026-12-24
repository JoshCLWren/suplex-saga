// Posing, ground contact and hands that find the other man.
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export const about = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180);
const HIPS = new THREE.Vector3(0, 0.955, -0.035);

/** A wrestler plus what is needed to pose him. */
export function rig(man, scene) {
  man.root.updateMatrixWorld(true);
  man.rest = {};
  for (const [name, o] of Object.entries(man.bones)) {
    man.rest[name] = { q: o.quaternion.clone(), parent: o.parent.getWorldQuaternion(new THREE.Quaternion()) };
  }
  man.pivot = new THREE.Group();
  man.pivot.add(man.root);
  scene.add(man.pivot);
  return man;
}

/** Turns a bone about an axis of the whole man, whatever way the bone itself is built. */
function turn(man, name, rotation) {
  const rest = man.rest[name];
  man.bones[name].quaternion.copy(rest.parent).invert().multiply(rotation).multiply(rest.parent).multiply(rest.q);
}

/*
 * A pose. x and z place the hips and h is their height; yaw turns him, pitch tips him (positive forwards),
 * roll spins him about his own spine. Legs: thigh (negative forwards), apart, knee, foot. Arms: lower (down
 * from a T), swing (negative forwards), elbow. Torso: spine (positive forwards), twist, lean, head, look.
 * ground 1 keeps his lowest part exactly on the mat.
 */
export function pose(man, p) {
  for (const [name, rest] of Object.entries(man.rest)) man.bones[name].quaternion.copy(rest.q);
  for (const [s, side, sign] of [['L', 'l', 1], ['R', 'r', -1]]) {
    turn(man, `thigh_${side}`, about(Z, p[`apart${s}`] * sign).multiply(about(X, p[`thigh${s}`])));
    turn(man, `calf_${side}`, about(X, p[`knee${s}`]));
    turn(man, `foot_${side}`, about(X, p[`foot${s}`]));
    turn(man, `upperarm_${side}`, about(X, p[`swing${s}`]).multiply(about(Z, -p[`lower${s}`] * sign)));
    turn(man, `lowerarm_${side}`, about(Y, -p[`elbow${s}`] * sign));
  }
  // half-closed hands, so they read as a wrestler's and not a mannequin's
  for (const [side, sign] of [['l', 1], ['r', -1]]) {
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      for (const joint of ['01', '02', '03']) turn(man, `${finger}_${joint}_${side}`, about(Z, -p.fist * sign));
    }
  }
  for (const spine of ['spine_01', 'spine_02', 'spine_03']) {
    turn(man, spine, about(Y, p.twist / 3).multiply(about(Z, p.lean / 3)).multiply(about(X, p.spine / 3)));
  }
  turn(man, 'neck_01', about(X, p.head / 2));
  turn(man, 'Head', about(Y, p.look).multiply(about(X, p.head / 2)));

  const b = man.build;
  man.pivot.position.set(p.x, p.h * b.h, p.z);
  man.pivot.quaternion.copy(about(Y, p.yaw)).multiply(about(X, p.pitch)).multiply(about(Y, p.roll));
  man.root.scale.set(b.w * b.h, b.h, b.w * b.h);
  man.root.position.copy(HIPS).multiply(man.root.scale).negate();
  man.pivot.updateMatrixWorld(true);
}

const point = (man, name) => man.bones[name].getWorldPosition(new THREE.Vector3());

// how far the flesh reaches around each bone
const PADDING = { Head: 0.13, neck_01: 0.08, spine_03: 0.17, spine_01: 0.14, pelvis: 0.13, upperarm_l: 0.08, upperarm_r: 0.08,
  lowerarm_l: 0.05, lowerarm_r: 0.05, hand_l: 0.03, hand_r: 0.03, calf_l: 0.07, calf_r: 0.07, foot_l: 0.06, foot_r: 0.06, ball_l: 0.02, ball_r: 0.02 };

/** Lifts him out of the mat, or with `amount` 1 sets him down exactly on it. */
export function settle(man, amount) {
  let low = Infinity;
  for (const [name, pad] of Object.entries(PADDING)) {
    const girth = name.startsWith('spine') || name === 'pelvis' ? man.build.belly : 1;
    low = Math.min(low, point(man, name).y - pad * girth * man.build.h);
  }
  const lift = low < 0 ? -low : -low * amount;
  man.pivot.position.y += lift;
  man.pivot.updateMatrixWorld(true);
}

/** A spot on a man, given in metres from one of his bones: across to his left, up, and out in front. */
export function spot(man, bone, across = 0, up = 0, front = 0) {
  const facing = man.pivot.getWorldQuaternion(new THREE.Quaternion());
  const chest = man.bones.spine_03.getWorldQuaternion(new THREE.Quaternion()).multiply(man.restSpine ??= restWorld(man, 'spine_03').invert());
  const out = new THREE.Vector3(across * man.build.w, up, front * man.build.belly).multiplyScalar(man.build.h);
  return point(man, bone).add(out.applyQuaternion(bone === 'pelvis' || bone.startsWith('thigh') ? facing : chest));
}
function restWorld(man, bone) {
  const q = new THREE.Quaternion();
  for (let o = man.bones[bone]; o.isBone; o = o.parent) q.premultiply(man.rest[o.name].q);
  return q.premultiply(man.rest.root.parent);
}

function aim(bone, from, to, weight) {
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  const wanted = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()).multiply(world).premultiply(parent);
  bone.quaternion.slerp(wanted, weight);
  bone.updateMatrixWorld(true);
}

/** Bends a two-bone limb so its end reaches `target`; `pole` is the way the middle joint should point. */
export function reach(man, limb, side, target, pole, weight) {
  if (weight <= 0.001) return;
  const [a, b, c] = limb === 'arm' ? [`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`] : [`thigh_${side}`, `calf_${side}`, `foot_${side}`];
  const S = point(man, a), E = point(man, b), W = point(man, c);
  const l1 = S.distanceTo(E), l2 = E.distanceTo(W);
  const dir = target.clone().sub(S);
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, dir.length()));
  dir.normalize();
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const middle = S.clone().addScaledVector(dir, l1 * cos).addScaledVector(bend, l1 * Math.sqrt(Math.max(0, 1 - cos * cos)));
  aim(man.bones[a], E.sub(S), middle.clone().sub(S), weight);
  const E2 = point(man, b);
  aim(man.bones[b], point(man, c).sub(E2), target.clone().sub(E2), weight);
}
