// Offline, build-time only. Extract torso-relative [forward, up, out] upper/lower
// arm directions. No source character, whole-body locomotion or Python runtime.
import * as THREE from 'three';
import fs from 'node:fs';
const [rigPath, trackPath] = process.argv.slice(2);
const rig = JSON.parse(fs.readFileSync(rigPath)),
  track = JSON.parse(fs.readFileSync(trackPath));
function sample(pose) {
  const rots = {},
    byName = {};
  for (const [i, id] of rig.ids.entries()) {
    const parent = rig.parent[id];
    const local = new THREE.Quaternion().fromArray(pose, 3 + i * 4);
    rots[id] = (rots[parent]?.clone() ?? new THREE.Quaternion()).multiply(local);
    byName[rig.names[i]] = id;
  }
  const chestInverse = rots[byName.chest].clone().invert();
  return ['rightLowerArm', 'rightHand'].map((name) => {
    const id = byName[name],
      parent = rig.parent[id];
    const v = new THREE.Vector3()
      .fromArray(rig.rest[id])
      .sub(new THREE.Vector3().fromArray(rig.rest[parent]))
      .applyQuaternion(rots[parent])
      .applyQuaternion(chestInverse)
      .normalize();
    return [v.z, v.y, v.x].map((x) => Number(x.toFixed(3)));
  });
}
console.log(JSON.stringify([28, 39, 49, 59, 68, 78, 86, 96].map((i) => sample(track.poses[i]))));
