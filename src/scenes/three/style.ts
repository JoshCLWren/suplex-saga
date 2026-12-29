// How the 3D men are lit: bright and from the front, to sit with the painted ring and referee.
/* eslint-disable @typescript-eslint/no-explicit-any */

export function light(THREE: any, scene: any): void {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a90a8, 3.4));
  const key = new THREE.DirectionalLight(0xfff1dc, 3.2);
  key.position.set(2, 4, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdde6ff, 1.4);
  fill.position.set(-5, 2, 3);
  scene.add(fill);
}
