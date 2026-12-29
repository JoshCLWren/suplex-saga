/**
 * Feet that should be planted but move. Checked over the whole time a foot stays down, not only pose to pose,
 * and for every pairing of sizes, because an override changes the path.
 */
import type { Man } from './body';
import { type Move, type Pose, type Result, SIZES } from './move';

const FEET = ['leftFoot', 'rightFoot'] as const;
const ROLES = ['attacker', 'defender'] as const;
/** A planted foot may settle this far, in metres. */
const SETTLE = 0.05;
/** Rolling from sole to toes or heel moves the named contact by up to about a foot's length. */
const ROLL = 0.3;
const ROUNDING = 1e-6;

type Spot = { forward: number; right: number };
type Plant = { since: string; from: string; first: Spot; at: Map<string, Spot> };

const apart = (a: Spot, b: Spot) => Math.hypot(a.forward - b.forward, a.right - b.right);

function slides(poses: readonly { id: string; man: Man }[], name: (typeof FEET)[number], who: string): string[] {
  const out: string[] = [];
  let plant: Plant | null = null;
  for (const { id, man } of poses) {
    const { target, touches, slides: meant } = man[name];
    if (target.kind !== 'space' || target.up > 0) {
      plant = null;
      continue;
    }
    const start = (): Plant => ({ since: id, from: target.from, first: target, at: new Map([[touches, target]]) });
    if (!plant || meant === 'yes' || plant.from !== target.from) {
      plant = start();
      continue;
    }
    // Back on a part of the foot used before: that spot. A new part: within a roll of where the plant began.
    const before = plant.at.get(touches);
    const far = apart(before ?? plant.first, target);
    if (far <= (before ? SETTLE : ROLL) + ROUNDING) {
      if (!before) plant.at.set(touches, target);
      continue;
    }
    out.push(
      `${who}.${name} slides ${Math.round(far * 100)} cm between "${plant.since}" and "${id}". ` +
        'Keep it in place, add a pose with the foot lifted (a step), or set "slides": "yes".'
    );
    plant = start();
  }
  return out;
}

type Size = (typeof SIZES)[number];

/** A man as he is actually posed for one pairing of sizes: the override if there is one, else the pose. */
export function manFor(
  file: Move,
  result: Result,
  pose: Pose,
  who: (typeof ROLES)[number],
  attackerSize: Size,
  defenderSize: Size
): Man {
  const swap = file.sizeOverrides.find(
    (o) =>
      o.result === result.id &&
      o.pose === pose.id &&
      o.who === who &&
      o.attackerSize === attackerSize &&
      o.defenderSize === defenderSize
  );
  return swap?.man ?? pose[who];
}

function resultSlides(file: Move, result: Result): string[] {
  const found = new Set<string>();
  for (const attackerSize of SIZES) {
    for (const defenderSize of SIZES) {
      for (const who of ROLES) {
        const poses = result.poses.map((pose) => ({
          id: pose.id,
          man: manFor(file, result, pose, who, attackerSize, defenderSize),
        }));
        for (const name of FEET) for (const line of slides(poses, name, who)) found.add(line);
      }
    }
  }
  return [...found].map((line) => `result "${result.id}": ${line}`);
}

export const plantProblems = (file: Move): string[] => file.results.flatMap((r) => resultSlides(file, r));
