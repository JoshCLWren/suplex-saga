import type { Man, Target } from '../../src/data/moveFile/body';

const mix = (a: number, b: number, share: number) => a + (b - a) * share;

type Direction = NonNullable<Man['leftHand']['elbow']>;
function vector(a: Direction, b: Direction, share: number): Direction {
  return { forward: mix(a.forward, b.forward, share), up: mix(a.up, b.up, share), right: mix(a.right, b.right, share) };
}
function direction(a: Direction | null, b: Direction | null, share: number) {
  return a && b ? vector(a, b, share) : structuredClone(share < 0.5 ? a : b);
}
type Point = Man['hips'];
function point(a: Point, b: Point, share: number): Point {
  if (a.from !== b.from) return structuredClone(share < 0.5 ? a : b);
  return {
    from: a.from,
    forward: mix(a.forward, b.forward, share),
    up: mix(a.up, b.up, share),
    right: mix(a.right, b.right, share),
  };
}

/** A grip or a ring hold cannot be halfway, so the nearer one wins. Two spots in the air can. */
function target(a: Target, b: Target, share: number): Target {
  if (a.kind === 'body' && b.kind === 'body' && a.who === b.who && a.part === b.part)
    return { ...a, offset: vector(a.offset, b.offset, share) };
  if (a.kind === 'ring' && b.kind === 'ring' && a.part === b.part)
    return { ...a, offset: vector(a.offset, b.offset, share) };
  if (a.kind !== 'space' || b.kind !== 'space' || a.from !== b.from) return structuredClone(share < 0.5 ? a : b);
  return {
    kind: 'space',
    from: a.from,
    forward: mix(a.forward, b.forward, share),
    up: mix(a.up, b.up, share),
    right: mix(a.right, b.right, share),
  };
}

/** The man as he looks `share` of the way from one pose to the next, written as a pose of its own. */
export function manBetween(a: Man, b: Man, share: number): Man {
  if (share === 0 || share === 1) return structuredClone(share === 0 ? a : b);
  const near = structuredClone(share < 0.5 ? a : b);
  return {
    ...near,
    hips: point(a.hips, b.hips, share),
    facing: mix(a.facing, b.facing, share),
    pitch: mix(a.pitch, b.pitch, share),
    roll: mix(a.roll, b.roll, share),
    chest: {
      bend: mix(a.chest.bend, b.chest.bend, share),
      side: mix(a.chest.side, b.chest.side, share),
      twist: mix(a.chest.twist, b.chest.twist, share),
    },
    head: { nod: mix(a.head.nod, b.head.nod, share), turn: mix(a.head.turn, b.head.turn, share) },
    leftHand: {
      ...near.leftHand,
      target: target(a.leftHand.target, b.leftHand.target, share),
      elbow: direction(a.leftHand.elbow, b.leftHand.elbow, share),
      palm: direction(a.leftHand.palm, b.leftHand.palm, share),
    },
    rightHand: {
      ...near.rightHand,
      target: target(a.rightHand.target, b.rightHand.target, share),
      elbow: direction(a.rightHand.elbow, b.rightHand.elbow, share),
      palm: direction(a.rightHand.palm, b.rightHand.palm, share),
    },
    leftFoot: {
      ...near.leftFoot,
      target: target(a.leftFoot.target, b.leftFoot.target, share),
      knee: direction(a.leftFoot.knee, b.leftFoot.knee, share),
    },
    rightFoot: {
      ...near.rightFoot,
      target: target(a.rightFoot.target, b.rightFoot.target, share),
      knee: direction(a.rightFoot.knee, b.rightFoot.knee, share),
    },
  };
}
