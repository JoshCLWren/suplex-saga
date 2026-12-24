import * as THREE from 'three';

export const ROPE_X = 3.6, ROPE_Z = 2.6;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

function box(scene, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/** A rope whose middle can be pushed out sideways. */
function rope(scene, from, to, color, push) {
  const material = mat(color, { roughness: 0.4 });
  const mesh = new THREE.Mesh(undefined, material);
  mesh.castShadow = true;
  scene.add(mesh);
  let bent = null;
  const set = (amount) => {
    if (amount === bent) return;
    bent = amount;
    const mid = from.clone().lerp(to, 0.5).addScaledVector(push, amount * 2);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 24, 0.032, 8);
  };
  set(0);
  return set;
}

export function makeRing(scene) {
  box(scene, ROPE_X * 2 + 0.3, 0.5, ROPE_Z * 2 + 0.3, mat(0xc9ced8), 0, -0.25, 0);
  box(scene, ROPE_X * 2 - 1.2, 0.012, ROPE_Z * 2 - 1.0, mat(0x2456b8), 0, 0.002, 0);
  box(scene, ROPE_X * 2 + 0.36, 0.34, ROPE_Z * 2 + 0.36, mat(0x14161f), 0, -0.66, 0);
  box(scene, 30, 0.1, 30, mat(0x07080d), 0, -0.9, 0);
  const corner = [[-1, -1, 0xc8102e], [1, 1, 0x1d4ed8], [-1, 1, 0xf2f2f2], [1, -1, 0xf2f2f2]];
  for (const [sx, sz, color] of corner) {
    box(scene, 0.12, 1.6, 0.12, mat(0x9aa0ad, { metalness: 0.7, roughness: 0.35 }), sx * (ROPE_X + 0.06), 0.55, sz * (ROPE_Z + 0.06));
    box(scene, 0.2, 1.02, 0.2, mat(color), sx * (ROPE_X - 0.04), 0.86, sz * (ROPE_Z - 0.04));
  }
  const left = [];
  for (const y of [0.52, 0.93, 1.34]) {
    const at = (x, z) => new THREE.Vector3(x, y, z);
    left.push(rope(scene, at(-ROPE_X, -ROPE_Z), at(-ROPE_X, ROPE_Z), 0xf1f2f6, new THREE.Vector3(-1, 0, 0)));
    rope(scene, at(ROPE_X, -ROPE_Z), at(ROPE_X, ROPE_Z), 0xf1f2f6, new THREE.Vector3(1, 0, 0));
    rope(scene, at(-ROPE_X, -ROPE_Z), at(ROPE_X, -ROPE_Z), 0xf1f2f6, new THREE.Vector3(0, 0, -1));
  }
  crowd(scene);
  return { bend: (amount) => left.forEach((set, i) => set(amount * (i === 1 ? 1 : 0.8))) };
}

/** A dim crowd, so the eye has something to measure movement against. */
function crowd(scene) {
  const rows = 7, seats = 64, total = rows * seats;
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.2, 3, 10), mat(0xffffff), total);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), mat(0xffffff), total);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const skins = [0x8a5a44, 0x5a3828, 0xb07a5c, 0x3a241a];
  // a fixed shuffle, so the crowd is the same every time
  const hash = (n) => (Math.sin(n * 91.7) * 43758.5453) % 1;
  for (let n = 0; n < total; n++) {
    const row = Math.floor(n / seats), i = n % seats;
    const x = -13 + (i / (seats - 1)) * 26 + Math.abs(hash(n)) * 0.14;
    const y = -0.45 + row * 0.36 + Math.abs(hash(n + 7)) * 0.09;
    const z = -5.2 - row * 0.75;
    dummy.position.set(x, y, z);
    dummy.scale.set(1, 1, 0.7);
    dummy.updateMatrix();
    bodies.setMatrixAt(n, dummy.matrix);
    bodies.setColorAt(n, tint.setHSL(Math.abs(hash(n + 3)), 0.35, 0.02 + 0.04 * Math.abs(hash(n + 5))));
    dummy.position.set(x, y + 0.38, z);
    dummy.scale.set(1, 1.1, 1);
    dummy.updateMatrix();
    heads.setMatrixAt(n, dummy.matrix);
    heads.setColorAt(n, tint.setHex(skins[Math.floor(Math.abs(hash(n + 11)) * 4)]).multiplyScalar(0.3));
  }
  scene.add(bodies, heads);
}
