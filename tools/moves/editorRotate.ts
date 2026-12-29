import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';

/** The world axis the camera looks along most directly, and which way along it the viewer stands. */
export interface ViewAxis {
  axis: 'forward' | 'up' | 'right';
  toward: 1 | -1;
}

export function viewAxis(toViewer: readonly [number, number, number]): ViewAxis {
  const [x, y, z] = toViewer.map(Math.abs);
  const i = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
  return { axis: (['forward', 'up', 'right'] as const)[i], toward: toViewer[i] < 0 ? -1 : 1 };
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const wrap = (degrees: number) => round(Math.abs(degrees) > 360 ? degrees % 360 : degrees);

type Spot = Man['hips'];

function orbit(spot: Spot, hips: Spot, axis: ViewAxis['axis'], turn: number): Spot {
  const x = spot.forward - hips.forward,
    y = spot.up - hips.up,
    z = spot.right - hips.right;
  const c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180);
  const [nx, ny, nz] =
    axis === 'right'
      ? [x * c - y * s, x * s + y * c, z]
      : axis === 'forward'
        ? [x, y * c - z * s, y * s + z * c]
        : [x * c + z * s, y, z * c - x * s];
  return {
    from: spot.from,
    forward: round(hips.forward + nx),
    up: round(Math.max(0, hips.up + ny)),
    right: round(hips.right + nz),
  };
}

/** Turns one man about his hips, counterclockwise about the world axis. Spots in the air go round with him. */
export function rotateMan(man: Man, axis: ViewAxis['axis'], turn: number): Man {
  const next = structuredClone(man);
  const away = Math.cos((man.facing * Math.PI) / 180) < 0 ? -1 : 1;
  if (axis === 'right') next.pitch = wrap(man.pitch - away * turn);
  else if (axis === 'forward') next.roll = wrap(man.roll + away * turn);
  else next.facing = wrap(man.facing - turn);
  for (const limb of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const) {
    const target = next[limb].target;
    if (target.kind === 'space' && target.from === next.hips.from)
      next[limb].target = { kind: 'space', ...orbit(target, next.hips, axis, turn) };
  }
  return next;
}

export interface Rotation {
  outcome: string;
  key: string;
  who: 'attacker' | 'defender';
  axis: ViewAxis['axis'];
  turn: number;
  later: boolean;
}

export function rotateSteps(doc: Move, r: Rotation): Move {
  const next = structuredClone(doc);
  const poses = next.results.find((v) => v.id === r.outcome)?.poses ?? [];
  const from = poses.findIndex((p) => p.id === r.key);
  if (from < 0 || !r.turn) return doc;
  const chosen = poses.slice(from, r.later ? poses.length : from + 1);
  for (const pose of chosen) pose[r.who] = rotateMan(pose[r.who], r.axis, r.turn);
  for (const o of next.sizeOverrides)
    if (o.result === r.outcome && o.who === r.who && chosen.some((p) => p.id === o.pose))
      o.man = rotateMan(o.man, r.axis, r.turn);
  next.status = 'draft';
  return next;
}
