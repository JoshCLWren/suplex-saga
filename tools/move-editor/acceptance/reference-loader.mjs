import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/+esm";
let serial = 0;
function model() {
  const size = [0.86, 1.17, 1][serial++ % 3];
  const root = new THREE.Group(),
    bones = new Map();
  function bone(name, parent, at) {
    const b = new THREE.Bone();
    b.name = name;
    const p = parent ? bones.get(parent) : null;
    const v = new THREE.Vector3(...at);
    const prev = p?.at ?? new THREE.Vector3();
    b.position.copy(v.clone().sub(prev));
    (p?.bone ?? root).add(b);
    bones.set(name, { bone: b, at: v });
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(name === "Head" ? 0.12 : 0.065),
      new THREE.MeshBasicMaterial({ color: 0xadc7e9 }),
    );
    b.add(mesh);
    if (p) {
      const offset = v.clone().sub(prev);
      const link = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, offset.length()),
        new THREE.MeshBasicMaterial({ color: 0x879ab0 }),
      );
      link.position.copy(offset.clone().multiplyScalar(0.5));
      link.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        offset.normalize(),
      );
      p.bone.add(link);
    }
  }
  bone("root", null, [0, 0, 0]);
  bone("pelvis", "root", [0, 0.95, 0]);
  bone("spine_01", "pelvis", [0, 1.08, 0]);
  bone("spine_02", "spine_01", [0, 1.22, 0]);
  bone("spine_03", "spine_02", [0, 1.36, 0]);
  bone("neck_01", "spine_03", [0, 1.52, 0]);
  bone("Head", "neck_01", [0, 1.66, 0]);
  for (const [s, z] of [
    ["l", -1],
    ["r", 1],
  ]) {
    bone("upperarm_" + s, "spine_03", [0, 1.44, 0.19 * z]);
    bone("lowerarm_" + s, "upperarm_" + s, [0, 1.44, 0.48 * z]);
    bone("hand_" + s, "lowerarm_" + s, [0, 1.44, 0.74 * z]);
    bone("middle_01_" + s, "hand_" + s, [0, 1.44, 0.83 * z]);
    bone("middle_02_" + s, "middle_01_" + s, [0, 1.44, 0.86 * z]);
    bone("thigh_" + s, "pelvis", [0, 0.92, 0.1 * z]);
    bone("calf_" + s, "thigh_" + s, [0, 0.5, 0.1 * z]);
    bone("foot_" + s, "calf_" + s, [0, 0.08, 0.1 * z]);
    bone("ball_" + s, "foot_" + s, [0.14, 0.02, 0.1 * z]);
  }
  root.scale.setScalar(size);
  root.updateMatrixWorld(true);
  return root;
}
export class GLTFLoader {
  setDRACOLoader() {
    return this;
  }
  async loadAsync() {
    return { scene: model(), animations: [] };
  }
  async parseAsync() {
    return this.loadAsync();
  }
}
