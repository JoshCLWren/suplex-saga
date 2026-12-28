// The 3D ring drawn under the match: mat, apron, posts, ropes and the soft contact shadows.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { STYLE, decalMaterial, ringMaterial } from './style';

const MAT = STYLE.ringRadius * 2;
const HOME_X = STYLE.rosterGap;

export function buildRing(scene: any, THREE: any): void {
  const matCanvas = document.createElement('canvas');
  matCanvas.width = 512;
  matCanvas.height = 512;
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
  const matTexture = new THREE.CanvasTexture(matCanvas);
  matTexture.colorSpace = THREE.SRGBColorSpace;
  const matTop = new THREE.Mesh(
    new THREE.PlaneGeometry(MAT, MAT),
    new THREE.MeshStandardMaterial({ map: matTexture, roughness: 0.9 })
  );
  matTop.rotation.x = -Math.PI / 2;
  matTop.position.y = 0.01;
  scene.add(matTop);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(MAT, 0.5, MAT), ringMaterial(THREE, STYLE.apron));
  apron.position.y = -0.26;
  scene.add(apron);

  const postR = 0.055;
  const corner = MAT / 2;
  for (const [x, z] of [
    [-corner, -corner],
    [corner, -corner],
    [-corner, corner],
    [corner, corner],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, 1.35, 12), ringMaterial(THREE, STYLE.post));
    post.position.set(x, 0.675, z);
    scene.add(post);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(postR * 2.1, postR * 2.1, 0.34, 12),
      ringMaterial(THREE, STYLE.pads)
    );
    pad.position.set(x, 0.95, z);
    scene.add(pad);
  }
  const ropeGeo = new THREE.CylinderGeometry(0.022, 0.022, MAT, 8);
  const ropeMat = ringMaterial(THREE, STYLE.rope);
  for (const h of [0.46, 0.76, 1.06]) {
    for (const z of [-corner, corner]) {
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.rotation.z = Math.PI / 2;
      rope.position.set(0, h, z);
      scene.add(rope);
    }
    for (const x of [-corner, corner]) {
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.rotation.x = Math.PI / 2;
      rope.position.set(x, h, 0);
      scene.add(rope);
    }
  }
  // A soft contact patch under each man keeps him on the mat rather than floating over it.
  for (const i of [-1, 1]) {
    const shadowTex = new THREE.CanvasTexture(shadowCanvas());
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), decalMaterial(THREE, shadowTex));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(i * HOME_X, 0.02, 0);
    shadow.renderOrder = 1;
    scene.add(shadow);
  }
}

function shadowCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}
