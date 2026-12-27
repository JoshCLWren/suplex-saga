// Works out, before a move starts, where both men are and how long it runs.
import { sampleMove, type MoveKey, type RingAnchors } from '../../data/moves';
import { heldAt } from '../../data/moves/held';
import { pairTime } from '../../systems/pairArt';
import { middle } from './place';
import { clamp, type Playing, type PlayOptions, type RingGeometry } from './types';

/** A man's middle stays this far in from the rope his back is against, in body heights. */
const BACK_TO_ROPE = 0.1;

/** Which picture of a painted hold is the one it rests on. */
export const HELD_PICTURE = 5;

/** Slides the action over when a throw would carry somebody through the ropes. */
export function fitInRing(ring: RingGeometry, keys: MoveKey[], x: number, dir: number, unit: number): number {
  let lo = 0;
  let hi = 0;
  for (const k of keys.slice(1)) {
    for (const b of [k.a, k.d]) {
      if (b.at) continue;
      lo = Math.min(lo, b.x);
      hi = Math.max(hi, b.x);
    }
  }
  const a = x + dir * lo * unit;
  const b = x + dir * hi * unit;
  const pad = 0.42 * unit;
  const left = Math.min(a, b) - pad;
  const right = Math.max(a, b) + pad;
  if (left < ring.left) return x + ring.left - left;
  if (right > ring.right) return x + ring.right - right;
  return x;
}

/** The move as it will be played. `painted` says whether a painted picture stands in for the two men. */
export function planMove(o: PlayOptions, geometry: RingGeometry, painted: boolean, resolve: () => void): Playing {
  const dir = o.attacker.team === 'player' ? 1 : -1;
  const unit = (o.attacker.visibleHeight + o.target.visibleHeight) / 2;
  const keys = o.move.keys;
  const g = geometry;
  const nearPost = dir > 0 ? g.postLeft : g.postRight;
  const farPost = dir > 0 ? g.postRight : g.postLeft;
  const upTop = o.move.group === 'toprope';
  const floorFrom = o.target.homeY;
  // A man on the top rope is fought in his corner, so the attacker goes back there to meet him
  const floorTo = upTop ? g.postY + 0.62 * unit : floorFrom;
  const fromX = upTop ? farPost : middle(o.target).x;
  // Nobody drags a man across the mat to stomp him: moves on a downed man happen where he lies
  const toX = upTop || o.move.group === 'ground' ? fromX : fitInRing(g, keys, fromX, dir, unit);
  // A man running the ropes goes all the way to them, which is well outside where men stand to fight
  const leftRope = g.ropeAt ? g.ropeAt(floorTo) + BACK_TO_ROPE * unit : g.left;
  const rightRope = g.ropeAt ? g.left + g.right - leftRope : g.right;
  const ring: RingAnchors = {
    nearRope: (((dir > 0 ? leftRope : rightRope) - toX) * dir) / unit,
    farRope: (((upTop ? farPost : dir > 0 ? rightRope : leftRope) - toX) * dir) / unit,
    post: ((nearPost - toX) * dir) / unit,
    postY: (floorTo - g.postY) / unit,
  };
  const contact = keys.find((k) => k.fx === 'hit' || k.fx === 'slam')?.t ?? keys[keys.length - 1].t;
  const start = sampleMove(keys, 0, ring).a;
  const a0 = middle(o.attacker);
  const far = Math.hypot(a0.x - (fromX + dir * start.x * unit), a0.y - (floorTo - (start.y + 0.5) * unit));
  return {
    ...o,
    dir,
    unit,
    ring,
    fromX,
    toX,
    floorFrom,
    floorTo,
    contact,
    resolve,
    walk: 0,
    keep: o.keep && o.outcome === 'land',
    // a walking pace: hurried across any distance, he glides with his legs barely moving
    walkMs: far < unit * 0.12 ? 1 : clamp((far / unit) * 420, 90, 1100),
    a0,
    d0: middle(o.target),
    ms: 0,
    freeze: 0,
    // a hold that stays on stops while he still has it gripped, before the animation lets go
    end:
      o.keep && o.outcome === 'land'
        ? painted
          ? pairTime(o.move.id, HELD_PICTURE) + 120
          : heldAt(keys, contact)
        : o.outcome === 'block'
          ? contact + 300
          : keys[keys.length - 1].t,
    lastKey: 0,
    impacts: 0,
    whiffed: false,
  };
}
