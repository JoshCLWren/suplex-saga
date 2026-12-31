// Where things are in each ring painting, as fractions of the picture.
import {
  farTurnbuckleTop,
  RING_VIEW,
  RING_MODEL,
  ringFloorDepth,
  ringProjection,
  sideRopeSpan,
  projectedRingMetre,
} from '../three/ring3d';
import type { RingGeometry } from '../stage/types';
import { GYM } from '../../data/arenaFile/gym';

const [gymPadX, gymPadY] = farTurnbuckleTop();

export interface RingBounds {
  matLeft: number;
  matRight: number;
  matTop: number;
  matBottom: number;
  topRopeY: number;
  postX: number;
  postTopY: number;
  man: number;
  apron: [number, number][];
  manager: [number, number];
  side: readonly [backX: number, backY: number, frontX: number, frontY: number];
}

// Where feet may stand on the painted canvas, and the back top rope, for each arena background PNG (2048x1024)
// 'apron' is where partners wait on the left side, front man first. The manager stands at the near end.
// 'man' is how tall a wrestler stands in each painting, so the top rope comes up to his chest
export const ARENA_RING_BOUNDS: Record<string, RingBounds> = {
  arena_indie: {
    matLeft: 0.5 - RING_VIEW.matWidth / 2,
    matRight: 0.5 + RING_VIEW.matWidth / 2,
    matTop: RING_VIEW.matCentreY - RING_VIEW.matDepth / 2,
    matBottom: RING_VIEW.matCentreY + RING_VIEW.matDepth / 2,
    topRopeY: GYM.layout.topRopeY,
    postX: gymPadX,
    postTopY: gymPadY,
    man: GYM.layout.man,
    apron: [
      [GYM.layout.apron.front.x, GYM.layout.apron.front.y],
      [GYM.layout.apron.back.x, GYM.layout.apron.back.y],
    ],
    manager: [GYM.layout.manager.x, GYM.layout.manager.y],
    side: [GYM.layout.side.backX, GYM.layout.side.backY, GYM.layout.side.frontX, GYM.layout.side.frontY],
  },
  arena_warehouse: {
    matLeft: 0.19,
    matRight: 0.81,
    matTop: 0.75,
    matBottom: 0.85,
    topRopeY: 0.57,
    postX: 0.237,
    postTopY: 0.555,
    man: 0.36,
    apron: [
      [0.155, 0.765],
      [0.207, 0.722],
    ],
    manager: [0.103, 0.812],
    side: [0.237, 0.716, 0.08, 0.86],
  },
  arena_stadium: {
    matLeft: 0.19,
    matRight: 0.81,
    matTop: 0.73,
    matBottom: 0.86,
    topRopeY: 0.575,
    postX: 0.27,
    postTopY: 0.52,
    man: 0.35,
    apron: [
      [0.178, 0.745],
      [0.214, 0.718],
    ],
    manager: [0.137, 0.785],
    side: [0.176, 0.69, 0.055, 0.88],
  },
};
export /** On the ringside paintings: where the floor is, and where a man still in the ring stands behind the ropes. */
const RINGSIDE_BOUNDS = {
  matLeft: 0.17,
  matRight: 0.83,
  matTop: 0.77,
  matBottom: 0.92,
  mat: 0.478,
  // a tag partner waits in his corner of the ring, which is further off in these paintings
  apron: [
    [0.185, 0.5],
    [0.235, 0.485],
  ] as [number, number][],
};
// Layout works in the original 118px-tall wrestler; WRESTLER_SPRITE_UNIT converts to painted frames
export { STAGE_REFERENCE_PX as OPAQUE_WRESTLER_PX } from '../three/modelScale';

/** Project one already-fitted ring background into gameplay coordinates. */
export function stageRingGeometry(
  mat: Pick<RingGeometry, 'left' | 'right' | 'top' | 'bottom'>,
  bounds: RingBounds,
  { left: bgLeft, top: bgTop, width: bgW, height: bgH }: { left: number; top: number; width: number; height: number },
  inRing: boolean,
  physicalGym: boolean
): RingGeometry {
  return {
    ...mat,
    postLeft: bgLeft + bgW * bounds.postX,
    postRight: bgLeft + bgW * (1 - bounds.postX),
    postY: bgTop + bgH * bounds.postTopY,
    nativeDepth: inRing
      ? {
          at: (y) => ringFloorDepth((y - bgTop) / bgH),
          floor: (z) => bgTop + ringProjection([0, 0, z])[1] * bgH,
          halfX: RING_MODEL.postX,
          halfZ: RING_MODEL.postZ,
        }
      : undefined,
    interiorAt: inRing
      ? (y) => {
          const [left, right] = sideRopeSpan((y - bgTop) / bgH);
          return [bgLeft + bgW * left, bgLeft + bgW * right];
        }
      : undefined,
    refereeMetreAt: physicalGym ? (y) => projectedRingMetre((y - bgTop) / bgH, bgW) : undefined,
    // Where the painted left side rope is for a man standing at this height; the right side mirrors it.
    ropeAt: inRing
      ? (y) => {
          const [backX, backY, frontX, frontY] = bounds.side;
          const down = ((y - bgTop) / bgH - backY) / (frontY - backY);
          return bgLeft + bgW * Math.max(0.04, backX + (frontX - backX) * down);
        }
      : undefined,
  };
}
