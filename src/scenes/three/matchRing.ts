// Ring geometry belongs to the live 3D scene, never to the hidden Phaser camera.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { STYLE, decalMaterial, ringMaterial } from './style';
import { HOME_X, type Bounds } from './moveFrames';

export const MAT = STYLE.ringRadius * 2;
export const FLOOR_Y = -0.51;

export function buildRing(THREE: any, scene: any): any[] {
  const matCanvas = document.createElement('canvas');
  matCanvas.width = matCanvas.height = 512;
  const ctx = matCanvas.getContext('2d')!;
  ctx.fillStyle = '#27407a';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#dce6ff';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.strokeStyle = '#8aa4e8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(24, 256);
  ctx.lineTo(488, 256);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(matCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const matTop = new THREE.Mesh(
    new THREE.PlaneGeometry(MAT, MAT),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 })
  );
  matTop.rotation.x = -Math.PI / 2;
  matTop.position.y = 0.01;
  scene.add(matTop);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(MAT, 0.5, MAT), ringMaterial(THREE, STYLE.apron));
  apron.position.y = -0.26;
  scene.add(apron);
  // Ringside floor extends past the apron for a real outside/return sequence.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAT * 3, MAT * 3), ringMaterial(THREE, STYLE.matEdge));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  scene.add(floor);

  const postR = 0.055;
  const corner = MAT / 2;
  // The camera watches from +Z. Far ropes and posts identify the ring without
  // painting a foreground rope across the skinned wrestlers on small screens.
  for (const x of [-corner, corner]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, 1.35, 12), ringMaterial(THREE, STYLE.post));
    post.position.set(x, 0.675, -corner);
    scene.add(post);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(postR * 2.1, postR * 2.1, 0.34, 12),
      ringMaterial(THREE, STYLE.pads)
    );
    pad.position.set(x, 0.95, -corner);
    scene.add(pad);
  }
  const ropeGeo = new THREE.CylinderGeometry(0.022, 0.022, MAT, 8);
  const ropeMat = ringMaterial(THREE, STYLE.rope);
  for (const h of [0.46, 0.76, 1.06]) {
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.rotation.z = Math.PI / 2;
    rope.position.set(0, h, -corner);
    scene.add(rope);
  }
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowCtx = shadowCanvas.getContext('2d')!;
  const g = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  shadowCtx.fillStyle = g;
  shadowCtx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  return [-1, 1].map((side) => {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), decalMaterial(THREE, shadowTex));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(side * HOME_X, 0.02, 0);
    shadow.renderOrder = 1;
    scene.add(shadow);
    return shadow;
  });
}

export function updateShadow(shadow: any, box: Bounds, outside: boolean): void {
  shadow.position.set((box.minX + box.maxX) / 2, outside ? FLOOR_Y + 0.02 : 0.02, (box.minZ + box.maxZ) / 2);
  shadow.scale.set(Math.max(0.7, box.maxX - box.minX), Math.max(0.7, box.maxZ - box.minZ), 1);
}
