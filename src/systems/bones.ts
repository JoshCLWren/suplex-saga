/**
 * A home-made bone rig (#234): each painted part hangs from its parent's joint, so a head can never come off its
 * neck and a weapon rides the hand bone. Pure math, no Phaser; the renderer reads the world transforms.
 * Angles are degrees, clockwise, 0 pointing right (Phaser's convention). Y grows downward.
 */

export interface BoneDef {
  name: string;
  parent: string | null;
  /** Where this bone's joint sits, in the parent's space: along the parent (x) and across it (y). */
  x: number;
  y: number;
  /** Resting angle relative to the parent. */
  angle: number;
  /** Joint to tip. A child usually starts at its parent's tip (x = parent length, y = 0). */
  length: number;
}

/** Local angle changes from rest, per bone. Bones not named stay at rest. */
export type Pose = Readonly<Record<string, number>>;

export interface Placed {
  x: number;
  y: number;
  angle: number;
  tipX: number;
  tipY: number;
}

export interface Root {
  x: number;
  y: number;
  angle?: number;
}

const RAD = Math.PI / 180;

/** Every bone's world joint, tip and angle. Parents must be listed before their children. */
export function place(bones: readonly BoneDef[], pose: Pose, root: Root): Record<string, Placed> {
  const out: Record<string, Placed> = {};
  for (const b of bones) {
    const parent = b.parent ? out[b.parent] : null;
    if (b.parent && !parent) throw new Error(`bone ${b.name} is listed before its parent ${b.parent}`);
    const baseAngle = parent ? parent.angle : (root.angle ?? 0);
    const ox = parent ? parent.x : root.x;
    const oy = parent ? parent.y : root.y;
    const c = Math.cos(baseAngle * RAD);
    const s = Math.sin(baseAngle * RAD);
    const x = ox + b.x * c - b.y * s;
    const y = oy + b.x * s + b.y * c;
    const angle = baseAngle + b.angle + (pose[b.name] ?? 0);
    out[b.name] = {
      x,
      y,
      angle,
      tipX: x + b.length * Math.cos(angle * RAD),
      tipY: y + b.length * Math.sin(angle * RAD),
    };
  }
  return out;
}

/**
 * Two-bone IK: world angles for an upper and lower limb starting at (x, y) so the lower tip lands on the target.
 * `bend` picks which way the middle joint points (1 or -1). Out of reach, the limb points straight at it.
 */
export function twoBone(
  x: number,
  y: number,
  upper: number,
  lower: number,
  targetX: number,
  targetY: number,
  bend: 1 | -1
): [number, number] {
  const dx = targetX - x;
  const dy = targetY - y;
  const toTarget = Math.atan2(dy, dx);
  const d = Math.min(Math.hypot(dx, dy), upper + lower);
  const reachable = Math.max(d, Math.abs(upper - lower) + 1e-6);
  const cosA = (upper * upper + reachable * reachable - lower * lower) / (2 * upper * reachable);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const first = toTarget - bend * a;
  const midX = x + upper * Math.cos(first);
  const midY = y + upper * Math.sin(first);
  const second = Math.atan2(targetY - midY, targetX - midX);
  return [first / RAD, second / RAD];
}

/** The pose that puts the tip of `lower` (a child of `upper`) on the target, keeping everything else. */
export function reach(
  bones: readonly BoneDef[],
  pose: Pose,
  root: Root,
  upper: string,
  lower: string,
  target: { x: number; y: number },
  bend: 1 | -1
): Pose {
  const defs = new Map(bones.map((b) => [b.name, b]));
  const up = defs.get(upper);
  const low = defs.get(lower);
  if (!up || !low || low.parent !== upper) throw new Error(`${lower} must hang from ${upper}`);
  const placed = place(bones, pose, root);
  const parentAngle = up.parent ? placed[up.parent].angle : (root.angle ?? 0);
  const [a1, a2] = twoBone(placed[upper].x, placed[upper].y, up.length, low.length, target.x, target.y, bend);
  return { ...pose, [upper]: norm(a1 - parentAngle - up.angle), [lower]: norm(a2 - a1 - low.angle) };
}

function norm(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Placeholder skeleton for the average build, facing right, in the doll's 384px cell units. Lengths get measured
 * from the painted parts sheet (docs/guides/bones_parts_order.txt) once it arrives.
 */
export const AVERAGE: readonly BoneDef[] = [
  { name: 'pelvis', parent: null, x: 0, y: 0, angle: -90, length: 34 },
  { name: 'torso', parent: 'pelvis', x: 34, y: 0, angle: 0, length: 78 },
  { name: 'neck', parent: 'torso', x: 78, y: 0, angle: 0, length: 14 },
  { name: 'head', parent: 'neck', x: 14, y: 0, angle: 0, length: 40 },
  { name: 'upperArmFar', parent: 'torso', x: 68, y: -6, angle: 170, length: 52 },
  { name: 'forearmFar', parent: 'upperArmFar', x: 52, y: 0, angle: -20, length: 46 },
  { name: 'handFar', parent: 'forearmFar', x: 46, y: 0, angle: 0, length: 18 },
  { name: 'upperArm', parent: 'torso', x: 68, y: 6, angle: 170, length: 52 },
  { name: 'forearm', parent: 'upperArm', x: 52, y: 0, angle: -20, length: 46 },
  { name: 'hand', parent: 'forearm', x: 46, y: 0, angle: 0, length: 18 },
  { name: 'thighFar', parent: 'pelvis', x: 0, y: -10, angle: 180, length: 62 },
  { name: 'shinFar', parent: 'thighFar', x: 62, y: 0, angle: 0, length: 60 },
  { name: 'footFar', parent: 'shinFar', x: 60, y: 0, angle: -90, length: 22 },
  { name: 'thigh', parent: 'pelvis', x: 0, y: 10, angle: 180, length: 62 },
  { name: 'shin', parent: 'thigh', x: 62, y: 0, angle: 0, length: 60 },
  { name: 'foot', parent: 'shin', x: 60, y: 0, angle: -90, length: 22 },
];
