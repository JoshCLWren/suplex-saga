import { requireSharedPoseClock } from '../../../src/data/moveFile/headTracks';
// Boundary evidence, not a solver: knowing endpoints is not proof the path between them is safe.
import type { Move, Pose, Result } from '../../../src/data/moveFile/move';
import type { Man } from '../../../src/data/moveFile/body';

function velocity(a: Man, b: Man, dt: number) {
  if (dt <= 0 || a.hips.from !== b.hips.from) return null;
  return {
    from: a.hips.from,
    forward: (b.hips.forward - a.hips.forward) / dt,
    up: (b.hips.up - a.hips.up) / dt,
    right: (b.hips.right - a.hips.right) / dt,
  };
}
/** Supply the already size-resolved result when inspecting a particular casting. */
export function boundary(r: Result, id: string) {
  requireSharedPoseClock(r);
  const i = r.poses.findIndex((k) => k.id === id);
  if (i < 0) throw Error('Unknown boundary: ' + id);
  const k = r.poses[i],
    prev = r.poses[i - 1],
    next = r.poses[i + 1];
  const poses = new Map(r.poses.map((p, j) => [p.id, j]));
  function active(from: string, to: string) {
    const a = poses.get(from),
      b = poses.get(to);
    return a !== undefined && b !== undefined && a <= i && i <= b;
  }
  function role(who: 'attacker' | 'defender') {
    const b = k[who];
    return {
      root: b.hips,
      facing: b.facing,
      pitch: b.pitch,
      roll: b.roll,
      feet: [b.leftFoot, b.rightFoot],
      hands: [b.leftHand, b.rightHand],
      incomingMeanVelocity: prev && velocity(prev[who], b, k.seconds - prev.seconds),
      outgoingMeanVelocity: next && velocity(b, next[who], next.seconds - k.seconds),
    };
  }
  return {
    id,
    seconds: k.seconds,
    ease: k.ease,
    pose: k,
    attacker: role('attacker'),
    defender: role('defender'),
    contacts: r.contacts.filter((c) => active(c.fromPose, c.toPose)),
    props: r.props.filter((p) => active(p.fromPose, p.toPose)),
    impact: r.impact?.pose === id ? r.impact : null,
    loopStart: r.heldLoopFrom === id,
    held: r.heldPose === id,
    ending: i === r.poses.length - 1 ? [r.attackerEnds, r.defenderEnds] : null,
  };
}
export function protectedKeys(r: Result, keys: Pose[], m: Move) {
  requireSharedPoseClock(r);
  const ids = new Set(keys.map((k) => k.id));
  return {
    impact: r.impact && ids.has(r.impact.pose) ? r.impact : null,
    held: r.heldPose && ids.has(r.heldPose) ? r.heldPose : null,
    loopStart: r.heldLoopFrom && ids.has(r.heldLoopFrom) ? r.heldLoopFrom : null,
    contactEdges: r.contacts.filter((c) => ids.has(c.fromPose) || ids.has(c.toPose)),
    propEdges: r.props.filter((p) => ids.has(p.fromPose) || ids.has(p.toPose) || p.angles.some((a) => ids.has(a.id))),
    overrides: m.sizeOverrides.filter((o) => o.result === r.id && ids.has(o.pose)),
  };
}
