// Where a man's fist is in each pose a weapon is held in, for every build.
import { BUILD_SCALE, DOLL_STANDING_PX, FLOOR_Y, FRAME_SCALE } from './paperDoll';
import type { BodyPose } from '../data/moves/format';
import type { BodyBuild } from '../types';

type Spot = readonly [x: number, y: number];
type Held = Partial<Record<BodyPose['p'], Spot>>;

/** The far fist in painted pixels, measured from the body sheets: repaint a body and these move with it. */
export const BATTLE_HANDS: Record<BodyBuild, Held> = {
  lean: {
    stand: [544, 314],
    step1: [528, 456],
    step2: [598, 298],
    windup: [230, 256],
    swing: [510, 332],
    armsup: [422, 92],
    grip: [480, 410],
    reach: [606, 380],
    walk_1: [528, 458],
    walk_2: [494, 440],
    walk_3: [290, 416],
    walk_4: [486, 462],
    run_1: [554, 306],
    run_2: [542, 286],
    run_3: [290, 340],
    run_4: [556, 320],
  },
  average: {
    stand: [584, 340],
    step1: [542, 434],
    step2: [602, 298],
    windup: [220, 260],
    swing: [500, 316],
    armsup: [432, 76],
    grip: [516, 388],
    reach: [612, 404],
    walk_1: [562, 444],
    walk_2: [506, 434],
    walk_3: [296, 422],
    walk_4: [488, 444],
    run_1: [566, 314],
    run_2: [556, 278],
    run_3: [292, 352],
    run_4: [556, 334],
  },
  heavyweight: {
    stand: [580, 346],
    step1: [542, 436],
    step2: [588, 308],
    windup: [228, 260],
    swing: [516, 298],
    armsup: [430, 78],
    grip: [500, 404],
    reach: [612, 406],
    walk_1: [540, 442],
    walk_2: [504, 446],
    walk_3: [286, 414],
    walk_4: [486, 450],
    run_1: [556, 298],
    run_2: [538, 294],
    run_3: [276, 344],
    run_4: [556, 320],
  },
  giant: {
    stand: [544, 236],
    step1: [534, 414],
    step2: [624, 278],
    windup: [202, 238],
    swing: [510, 310],
    armsup: [460, 52],
    grip: [496, 366],
    reach: [584, 320],
    walk_1: [540, 422],
    walk_2: [502, 428],
    walk_3: [282, 388],
    walk_4: [500, 422],
    run_1: [578, 292],
    run_2: [566, 254],
    run_3: [290, 336],
    run_4: [566, 312],
  },
};

/** A painted spot as body heights from his feet: across toward where he faces, and up. */
export function handSpot(build: BodyBuild, [x, y]: Spot): { across: number; up: number } {
  const k = (FRAME_SCALE * BUILD_SCALE[build]) / DOLL_STANDING_PX;
  return { across: (x - 384) * k, up: (FLOOR_Y[build] - y) * k };
}
