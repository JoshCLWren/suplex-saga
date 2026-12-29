/** Where the named parts of a posed man are, and which way they face. */
import type { BODY_POINTS } from '../../../data/moveFile/body';
import { add, turn, type Vec } from '../../../data/moveFile/vec';
import type { Skeleton } from './skeleton';

type Part = (typeof BODY_POINTS)[number];
/** The bones a part lies between, the bone it turns with, and how far its surface is out to the front. */
interface Where {
  a: string;
  b?: string;
  turns: string;
  front?: number;
}

const DEPTH = 0.12;
const side = (s: 'l' | 'r') => ({
  shoulder: { a: `upperarm_${s}`, turns: `upperarm_${s}` },
  upper_arm: { a: `upperarm_${s}`, b: `lowerarm_${s}`, turns: `upperarm_${s}` },
  elbow: { a: `lowerarm_${s}`, turns: `lowerarm_${s}` },
  forearm: { a: `lowerarm_${s}`, b: `hand_${s}`, turns: `lowerarm_${s}` },
  wrist: { a: `hand_${s}`, turns: `hand_${s}` },
  hand: { a: `middle_01_${s}`, turns: `hand_${s}` },
  thigh: { a: `thigh_${s}`, b: `calf_${s}`, turns: `thigh_${s}` },
  knee: { a: `calf_${s}`, turns: `calf_${s}` },
  shin: { a: `calf_${s}`, b: `foot_${s}`, turns: `calf_${s}` },
  ankle: { a: `foot_${s}`, turns: `foot_${s}` },
  foot: { a: `ball_${s}`, turns: `foot_${s}` },
});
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

/** `offset` is forward, up, right in the part's own directions. Models are bound standing, facing +x. */
export function partAt(man: Skeleton, part: Part, offset: Vec): Vec {
  const where = PARTS[part];
  const at = where.b ? man.between(where.a, where.b) : man.at(where.a);
  return add(at, turn(man.turned(where.turns), [offset[0] + (where.front ?? 0), offset[1], offset[2]]));
}
