// A true Three.js gym ring projected once into matching static layers. The live stage preserves
// the old 560:420 logical art aspect and indie mat anchors, so actor/camera coordinates do not move.
import { GYM } from '../../data/arenaFile/gym';
import { solveProjection } from '../../data/arenaFile/projection';

export const RING_VIEW = GYM.view;
const heights = GYM.model.ropeHeights;
const ropeHeights: readonly [number, number, number] = [heights.bottom, heights.middle, heights.top];
export const RING_MODEL = { ...GYM.model, ropeHeights };
export type RingLayer = 'base' | 'front' | 'posts';
export type RingPoint = readonly [x: number, y: number, z: number];

// The standard 4 m training mat: old logical playable rectangle 19–81%, 76–93%.
const matDistance = GYM.camera.matDistance;
export const { pxPerMetre, cameraElevation, cameraTargetY, cameraDistance, cameraFov, aim } = solveProjection(
  RING_VIEW,
  matDistance
);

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
    { x: -x, z: -z, layer: 'base', colour: GYM.details.post.colours.farLeft },
    { x, z: -z, layer: 'base', colour: GYM.details.post.colours.farRight },
    { x: -x, z, layer: 'posts', colour: GYM.details.post.colours.nearLeft },
    { x, z, layer: 'posts', colour: GYM.details.post.colours.nearRight },
  ] as const;
}

/** Three independently projected layers, all rendered from the same geometry and camera. */
export const RING_ART = GYM.art;

/** Near ropes convey enclosure without hiding fighters, live impact or a counted cover. */
export const nearRopeOpacity = (playing: boolean, phase: string): number =>
  playing || phase === 'animating' || phase === 'ending'
    ? GYM.layout.nearRopeOpacity.active
    : GYM.layout.nearRopeOpacity.idle;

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

/** Shared actor metre at the neutral fighter foot depth in the rendered gym projection.
 * Fighter support and native animation share the neutral-plane metre; the referee uses his own floor depth. */
export function projectedRingMetre(floorFraction: number, imageWidth: number): number {
  const z = ringFloorDepth(floorFraction);
  return (ringProjection([1, 0, z])[0] - ringProjection([0, 0, z])[0]) * imageWidth;
}
