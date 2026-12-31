// A true Three.js gym ring projected once into matching static layers. The live stage preserves
// the old 560:420 logical art aspect and indie mat anchors, so actor/camera coordinates do not move.
export const RING_VIEW = {
  width: 560,
  height: 420,
  matHalf: 2,
  matWidth: 0.62,
  matDepth: 0.17,
  matCentreY: 0.845,
} as const;
export const RING_MODEL = {
  platformWidth: 5.22,
  platformDepth: 4.34,
  platformHeight: 0.25,
  postX: 2.5,
  postZ: 2.07,
  postHeight: 1.66,
  ropeHeights: [0.5, 1.0, 1.5],
  ropeRadius: 0.022,
  padInset: 0.13,
  padTrimOffset: 0.125,
  padTrimHeight: 0.035,
} as const;
export type RingLayer = 'base' | 'front' | 'posts';
export type RingPoint = readonly [x: number, y: number, z: number];

// The standard 4 m training mat: old logical playable rectangle 19–81%, 76–93%.
export const pxPerMetre = (RING_VIEW.width * RING_VIEW.matWidth) / (RING_VIEW.matHalf * 2);
// Perspective foreshortening makes all four sides visible while the logical gameplay mat stays
// exactly where it was. Solve for the camera elevation/aim from the two logical depth anchors.
const matDistance = 18;
const nearY = (RING_VIEW.matCentreY + RING_VIEW.matDepth / 2 - 0.5) * RING_VIEW.height;
const farY = (RING_VIEW.matCentreY - RING_VIEW.matDepth / 2 - 0.5) * RING_VIEW.height;
let slant = 0;
for (let i = 0; i < 8; i++)
  slant =
    (nearY - farY) / (4 * pxPerMetre) -
    ((nearY + farY) * Math.sqrt(1 - slant * slant)) / (2 * pxPerMetre * matDistance);
export const cameraElevation = Math.asin(slant);
const aim =
  (nearY + farY) / (2 * pxPerMetre) + ((farY - nearY) * Math.cos(cameraElevation)) / (pxPerMetre * matDistance);
export const cameraTargetY = aim / Math.cos(cameraElevation);
export const cameraDistance = matDistance - cameraTargetY * Math.sin(cameraElevation);
export const cameraFov = (2 * Math.atan(RING_VIEW.height / (2 * pxPerMetre * matDistance)) * 180) / Math.PI;

export function ringProjection([x, y, z]: RingPoint): readonly [number, number] {
  const depth = matDistance - y * Math.sin(cameraElevation) - z * Math.cos(cameraElevation);
  const scale = (pxPerMetre * matDistance) / depth;
  return [
    0.5 + (x * scale) / RING_VIEW.width,
    0.5 + ((aim - y * Math.cos(cameraElevation) + z * Math.sin(cameraElevation)) * scale) / RING_VIEW.height,
  ];
}

/** Top centre of the far left turnbuckle trim, shared by climb, perch and dive staging. */
export function farTurnbuckleTop(): readonly [number, number] {
  const { postX, postZ, ropeHeights, padInset, padTrimOffset, padTrimHeight } = RING_MODEL;
  return ringProjection([-postX + padInset, ropeHeights[2] + padTrimOffset + padTrimHeight / 2, -postZ + padInset]);
}

/** Every side has the same three real height-separated ropes, with the near side on its own layer. */
const point = (x: number, y: number, z: number): RingPoint => [x, y, z];
export function ringRopes() {
  const { postX: x, postZ: z, ropeHeights } = RING_MODEL;
  const sides = [
    { id: 'far', from: [-x, -z], to: [x, -z], layer: 'base' },
    { id: 'left', from: [-x, -z], to: [-x, z], layer: 'base' },
    { id: 'right', from: [x, -z], to: [x, z], layer: 'base' },
    { id: 'near', from: [-x, z], to: [x, z], layer: 'front' },
  ] as const;
  return sides.flatMap((side) =>
    ropeHeights.map((height) => ({
      side: side.id,
      height,
      layer: side.layer,
      from: point(side.from[0], height, side.from[1]),
      to: point(side.to[0], height, side.to[1]),
    }))
  );
}

export function ringCorners() {
  const { postX: x, postZ: z } = RING_MODEL;
  return [
    { x: -x, z: -z, layer: 'base', colour: 'red' },
    { x, z: -z, layer: 'base', colour: 'blue' },
    { x: -x, z, layer: 'posts', colour: 'blue' },
    { x, z, layer: 'posts', colour: 'red' },
  ] as const;
}

/** Three independently projected layers, all rendered from the same geometry and camera. */
export const RING_ART = {
  base: { key: 'ring_3d', file: 'assets/3d/ring/gym-ring-base-39c60910.png' },
  front: { key: 'ring_3d_front', file: 'assets/3d/ring/gym-ring-front-05255aa0.png' },
  posts: { key: 'ring_3d_posts', file: 'assets/3d/ring/gym-ring-posts-2c146988.png' },
} as const;

/** Near ropes convey enclosure without hiding fighters, live impact or a counted cover. */
export const nearRopeOpacity = (playing: boolean, phase: string): number =>
  playing || phase === 'animating' || phase === 'ending' ? 0.1 : 0.42;

/** The projection of a straight side at floor height is a straight image line.
 * Interpolate its x at the foot-level pixel, not the camera-clamped playable rectangle. */
export function sideRopeSpan(floorFraction: number): readonly [number, number] {
  const [farX, farY] = ringProjection([-RING_MODEL.postX, 0, -RING_MODEL.postZ]);
  const [nearX, nearY] = ringProjection([-RING_MODEL.postX, 0, RING_MODEL.postZ]);
  const depth = Math.max(0, Math.min(1, (floorFraction - farY) / (nearY - farY)));
  const x = farX + (nearX - farX) * depth;
  return [x, 1 - x];
}

/** Invert the same perspective projection at mat height. */
export function ringFloorDepth(floorFraction: number): number {
  let lo: number = -RING_MODEL.postZ,
    hi: number = RING_MODEL.postZ;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (ringProjection([0, 0, mid])[1] < floorFraction) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
