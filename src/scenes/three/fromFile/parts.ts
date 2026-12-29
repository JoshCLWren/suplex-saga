/** Where the named parts of a posed man are. Each part has its own forward, up and right. */
import type { BODY_POINTS } from '../../../data/moveFile/body';
import { add, arc, inverse, scale, sub, turn, unit, type Vec } from '../../../data/moveFile/vec';
import type { Skeleton } from './skeleton';

/** The height the files are written for, in metres. */
export const REFERENCE = 1.8;
export const sizeOf = (man: Skeleton): number => man.height() / REFERENCE;

type Part = (typeof BODY_POINTS)[number];
interface Where {
  a: string;
  b?: string;
  turns: string;
  /** For a limb: the bones from its body end to its far end. */
  along?: [string, string];
  /** How far its surface is out to the front, on the reference man. */
  front?: number;
}

const DEPTH = 0.12;
const side = (s: 'l' | 'r') => {
  const upper: [string, string] = [`upperarm_${s}`, `lowerarm_${s}`];
  const fore: [string, string] = [`lowerarm_${s}`, `hand_${s}`];
  const thigh: [string, string] = [`thigh_${s}`, `calf_${s}`];
  const shin: [string, string] = [`calf_${s}`, `foot_${s}`];
  return {
    shoulder: { a: `upperarm_${s}`, turns: `upperarm_${s}` },
    upper_arm: { a: upper[0], b: upper[1], turns: upper[0], along: upper },
    elbow: { a: `lowerarm_${s}`, turns: upper[0], along: upper },
    forearm: { a: fore[0], b: fore[1], turns: fore[0], along: fore },
    wrist: { a: `hand_${s}`, turns: `hand_${s}`, along: fore },
    hand: { a: `middle_01_${s}`, turns: `hand_${s}`, along: fore },
    thigh: { a: thigh[0], b: thigh[1], turns: thigh[0], along: thigh },
    knee: { a: `calf_${s}`, turns: thigh[0], along: thigh },
    shin: { a: shin[0], b: shin[1], turns: shin[0], along: shin },
    ankle: { a: `foot_${s}`, turns: shin[0], along: shin },
    foot: { a: `ball_${s}`, turns: `foot_${s}` },
  } satisfies Record<string, Where>;
};
const l = side('l');
const r = side('r');

const PARTS: Record<Part, Where> = {
  head: { a: 'Head', turns: 'Head' },
  neck: { a: 'neck_01', turns: 'neck_01' },
  chest: { a: 'spine_03', turns: 'spine_03', front: DEPTH },
  upper_back: { a: 'spine_03', turns: 'spine_03', front: -DEPTH },
  belly: { a: 'spine_01', turns: 'spine_01', front: DEPTH },
  lower_back: { a: 'spine_01', turns: 'spine_01', front: -DEPTH },
  hips: { a: 'pelvis', turns: 'pelvis' },
  left_shoulder: l.shoulder,
  left_upper_arm: l.upper_arm,
  left_elbow: l.elbow,
  left_forearm: l.forearm,
  left_wrist: l.wrist,
  left_hand: l.hand,
  left_thigh: l.thigh,
  left_knee: l.knee,
  left_shin: l.shin,
  left_ankle: l.ankle,
  left_foot: l.foot,
  right_shoulder: r.shoulder,
  right_upper_arm: r.upper_arm,
  right_elbow: r.elbow,
  right_forearm: r.forearm,
  right_wrist: r.wrist,
  right_hand: r.hand,
  right_thigh: r.thigh,
  right_knee: r.knee,
  right_shin: r.shin,
  right_ankle: r.ankle,
  right_foot: r.foot,
};

/**
 * `offset` is forward, up, right in the part's own directions, on the reference man. For a limb they are its
 * directions when it hangs at his side, so up is always towards its body end.
 */
export function partAt(man: Skeleton, part: Part, offset: Vec): Vec {
  const where = PARTS[part];
  const at = where.b ? man.between(where.a, where.b) : man.at(where.a);
  let own = scale(add(offset, [where.front ?? 0, 0, 0]), sizeOf(man));
  if (where.along) {
    const [from, to] = where.along;
    // bind directions are those of the hanging limb, carried back to how the limb was bound
    own = turn(inverse(arc(unit(sub(man.stood(to), man.stood(from))), [0, -1, 0])), own);
  }
  return add(at, turn(man.turned(where.turns), own));
}
