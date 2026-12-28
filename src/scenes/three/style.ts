// The one place the 3D match's look lives: palette, lighting and the shading used on the men and ring.
// Swap these for another art style (pixel, hand-painted, realistic) without touching the stage.
/* eslint-disable @typescript-eslint/no-explicit-any */

export const STYLE = {
  background: 0x0b1020,
  mat: 0x27407a,
  matEdge: 0x16264d,
  matMark: 0x8aa4e8,
  apron: 0x1b2c59,
  post: 0xdce6ff,
  pads: 0xc0263a,
  rope: 0xb8c8f0,
  ambient: 0x8899cc,
  ambientIntensity: 1.35,
  keyLight: 0xfff0d0,
  keyIntensity: 2.1,
  rimLight: 0x6ea8ff,
  rimIntensity: 0.9,
  roughness: 0.82,
  metalness: 0.0,
  faceSize: 0.48,
  hairSize: 0.48,
  faceForward: 0.12,
  faceUp: 0.11,
  hairUp: 0.15,
  hairBack: 0.13,
  viewDistance: 7.2,
  viewHeight: 1.7,
  lookAt: [0, 0.92, 0],
  ringRadius: 2.6,
  rosterGap: 0.72,
};

/** The shaded skin/gear material used on the body mesh (which carries its region in vertex colours). */
export function bodyMaterial(THREE: any): any {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: STYLE.roughness,
    metalness: STYLE.metalness,
  });
}

/** The shading for steel: apron, posts, pads, ropes. */
export function ringMaterial(THREE: any, color: number): any {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15 });
}

/** The painted face and hair cards are unlit, so the painting stays crisp. */
export function decalMaterial(THREE: any, map: any): any {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}
