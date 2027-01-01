import * as THREE from 'three';

// A small rented civic hall: tiered wooden benches flank the aisle, under low
// exposed rafters and warm house lights. All dimensions are world metres.
// The scenery never owns ring, player, camera or collision geometry.
export function buildIndieHall(group: THREE.Group): void {
  const surface = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.89 });
  const brick = surface(0x673c36),
    floor = surface(0x352e2a),
    timber = surface(0x764d31);
  const pale = surface(0xad7952),
    steel = surface(0x33363c),
    drape = surface(0x7d2531);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffdd9a });
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  box(0, -0.34, 0, 18, 0.12, 16, floor);
  box(0, 2.25, -5.5, 18, 5.1, 0.2, brick);
  for (let x = -9; x <= 9; x += 2) {
    box(x, 1.97, -5.3, 0.13, 4.55, 0.14, timber);
    box(x, 3.86, -3.5, 0.14, 0.21, 4, timber);
  }
  box(0, 3.95, -3.45, 18, 0.13, 4.1, steel);
  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    box(x, 3.73, -3.85, 0.83, 0.14, 0.28, steel);
    box(x, 3.635, -3.85, 0.74, 0.052, 0.24, lamp);
  }
  // Two banks face the ring. The aisle gap and railings stay behind the posts.
  for (const side of [-1, 1])
    for (let row = 0; row < 4; row++) {
      const x = side * 3.35,
        z = -3.05 - row * 0.55,
        y = row * 0.3;
      box(x, y - 0.11, z, 5.2, 0.24, 0.68, timber);
      box(x, y + 0.07, z, 5.25, 0.13, 0.47, pale);
      box(x, y + 0.3, z - 0.24, 5.25, 0.24, 0.07, timber);
    }
  box(0, 1.04, -5.27, 1.31, 2.63, 0.15, steel);
  for (const x of [-0.39, 0.39]) box(x, 1.04, -5.12, 0.63, 2.45, 0.16, drape);
  // The venue name belongs to the scene, rather than an overlaid HUD banner.
  const sign = document.createElement('canvas');
  sign.width = 768;
  sign.height = 112;
  const ctx = sign.getContext('2d')!;
  ctx.fillStyle = '#421d22';
  ctx.fillRect(0, 0, 768, 112);
  ctx.strokeStyle = '#cf9d64';
  ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 754, 98);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 61px sans-serif';
  ctx.fillStyle = '#ffe8bf';
  ctx.fillText('SMOKY INDIE HALL', 384, 59);
  const texture = new THREE.CanvasTexture(sign);
  texture.colorSpace = THREE.SRGBColorSpace;
  const placard = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.54), new THREE.MeshBasicMaterial({ map: texture }));
  placard.position.set(0, 2.94, -5.1);
  group.add(placard);
}
