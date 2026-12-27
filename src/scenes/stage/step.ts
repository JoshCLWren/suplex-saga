// One frame of a move in progress.
import { sampleMove, type BodyPose } from '../../data/moves';
import { impactOf } from '../../systems/impact';
import { walkFrame } from '../../systems/paperDoll';
import type { CombatUnit } from '../BattleScene';
import type { StageCamera } from './camera';
import { floorUnder } from './fall';
import type { BodyLayers } from './layers';
import type { PairPictures } from './pairPictures';
import { FRAME_OF, pose, put } from './place';
import {
  clamp,
  ROPE_GIVE,
  ROPE_GIVE_MS,
  smooth,
  type Frozen,
  type Held,
  type Playing,
  type RingGeometry,
} from './types';
import type { HeldWeapons } from './weapons';

/** How fast moves play against the times they are keyed at. */
const MOVE_TEMPO = 1.1;
/** How long each step of the walk into a move shows. */
const APPROACH_STEP_MS = 130;

/** What a move is drawn with. */
export interface Parts {
  ring: RingGeometry;
  layers: BodyLayers;
  pictures: PairPictures;
  weapons: HeldWeapons;
  camera: StageCamera;
}

/** Draws the next frame. Gives back nothing while the move goes on, and at its end the hold left on, if any. */
export function stepMove(m: Playing, dtMs: number, parts: Parts): { held: Held | null } | null {
  const { ring: geometry, layers, pictures, weapons, camera } = parts;
  const { attacker, target, dir, unit } = m;
  const depth = 1200;
  if (m.walk < m.walkMs) {
    m.walk = Math.min(m.walkMs, m.walk + dtMs);
    const t = m.walk / m.walkMs;
    const f = sampleMove(m.move.keys, 0, m.ring);
    const floor = m.floorFrom + (m.floorTo - m.floorFrom) * t;
    const go = (u: CombatUnit, from: Playing['a0'], b: BodyPose, side: 1 | -1, walking: boolean) => {
      const x = m.fromX + dir * b.x * unit;
      const y = m.floorTo - b.y * unit - u.visibleHeight / 2;
      const nx = from.x + (x - from.x) * t;
      const ny = from.y + (y - from.y) * t;
      const frame = walking ? walkFrame(m.walk / APPROACH_STEP_MS) : FRAME_OF[b.p];
      const flip = walking && Math.abs(x - from.x) > unit * 0.2 ? x < from.x : b.f * side * dir < 0;
      put(u, nx, ny, from.r + (b.r * dir - from.r) * t, frame, flip, side > 0 ? depth + 2 : depth);
      u.groundY = u === target ? floor : from.y + u.visibleHeight / 2 + (m.floorTo - from.y - u.visibleHeight / 2) * t;
    };
    go(target, m.d0, f.d, -1, false);
    go(attacker, m.a0, f.a, 1, m.walkMs > 80 && f.a.y < 0.2);
    camera.follow(m);
    return null;
  }
  if (pictures.sprite?.visible && (m.freeze > 0 || m.rope)) {
    attacker.sprite!.setVisible(false);
    target.sprite!.setVisible(false);
  }
  if (m.freeze > 0) {
    m.freeze -= dtMs;
    const s = target.sprite!;
    s.x += (Math.floor(m.freeze / 22) % 2 ? 1 : -1) * unit * 0.02;
    return null;
  }
  if (m.rope) {
    // Time stands still for the move while the ropes stretch and send him back
    m.rope.ms += dtMs;
    const t = Math.min(1, m.rope.ms / ROPE_GIVE_MS);
    m.rope.u.sprite!.x = m.rope.x + m.rope.out * Math.sin(t * Math.PI) * ROPE_GIVE * unit;
    if (t >= 1) m.rope = undefined;
    camera.follow(m);
    return null;
  }
  m.ms = Math.min(m.end, m.ms + dtMs * MOVE_TEMPO);
  const ox = m.fromX + (m.toX - m.fromX) * smooth(clamp(m.ms / Math.max(1, m.contact), 0, 1));
  // the ropes and posts stay put while the rest of the move slides to where it fits
  const slid = ((m.toX - ox) * dir) / unit;
  const ring = {
    ...m.ring,
    nearRope: m.ring.nearRope + slid,
    farRope: m.ring.farRope + slid,
    post: m.ring.post + slid,
  };
  const f = sampleMove(m.move.keys, m.outcome === 'block' ? Math.min(m.ms, m.contact - 1) : m.ms, ring);
  // only a move off the top has two floors, and a blocked one never leaves the corner
  const floor = m.outcome === 'land' ? floorUnder(m.move.keys, m.ms, m.floorTo, m.floorFrom) : m.floorTo;
  let a = f.a;
  let d = f.d;
  let dFloor = floor;
  if (m.outcome === 'dodge') {
    const flat = m.move.rules.foe[0] === 'down';
    const t = smooth(clamp((m.ms - m.contact + 240) / 220, 0, 1));
    const s = sampleMove(m.move.keys, 0, m.ring).d;
    d = { ...s, p: flat ? 'onback' : t > 0 && t < 1 ? 'step1' : 'stand', x: s.x + t * (flat ? 0.8 : 0.3), r: 0 };
    if (!flat) dFloor = floor - t * unit * 0.24;
    const crash = m.move.group === 'diving' || m.move.group === 'running';
    if (crash && m.ms > m.contact) {
      const fall = clamp((m.ms - m.contact) / 220, 0, 1);
      a = { ...a, p: 'onbelly', y: Math.max(0, a.y * (1 - fall)), r: a.r * (1 - fall), f: 1 };
    }
  } else if (m.outcome === 'block' && m.ms >= m.contact) {
    const t = smooth(clamp((m.ms - m.contact) / 280, 0, 1));
    a = { ...a, p: 'hurt', x: a.x - 0.5 * t, y: a.y * (1 - t), r: -10 * Math.sin(t * Math.PI) };
    d = { ...sampleMove(m.move.keys, 0, m.ring).d, r: 0 };
    if (d.p === 'stand') d.p = t < 0.8 ? 'punch' : 'stand';
  }
  const aFront = f.front === 'a';
  layers.untuck(target);
  layers.untuck(attacker);
  pose(m, target, d, -1, ox, dFloor, aFront ? depth : depth + 4);
  pose(m, attacker, a, 1, ox, floor, depth + 2);
  layers.wrap(attacker, FRAME_OF[a.p], depth + 5);
  if (d.tuck) layers.tuck(target, d, depth - 1);
  if (a.tuck) layers.tuck(attacker, a, depth - 1);
  pictures.show(m, ox - dir * 0.4 * unit, floor, depth + 3);
  if (m.weapon) weapons.hold(attacker, m.weapon, a, f.w, ox, floor, m.dir, unit, depth + 3);

  while (m.lastKey < f.index || (m.outcome === 'block' && !m.whiffed && m.ms >= m.contact)) {
    if (m.outcome === 'block' && m.ms >= m.contact) {
      m.whiffed = true;
      m.onWhiff?.();
      break;
    }
    const key = m.move.keys[++m.lastKey];
    if (key.fx === 'rope') {
      const u = key.d.at ? target : attacker;
      const x = u.sprite!.x;
      const out = x < (geometry.left + geometry.right) / 2 ? -1 : 1;
      m.rope = { u, out, x, ms: 0 };
      m.onRope?.(x);
    }
    if (key.fx === 'hit' || key.fx === 'slam') {
      if (m.outcome === 'dodge') {
        if (!m.whiffed) m.onWhiff?.();
        m.whiffed = true;
        continue;
      }
      const ax = ox + dir * a.x * unit;
      const dx = ox + dir * d.x * unit;
      const x = key.fx === 'hit' ? dx + (ax - dx) * 0.3 : dx;
      const y = key.fx === 'hit' ? floor - (d.y + (m.move.rules.foe[0] === 'down' ? 0.2 : 0.7)) * unit : floor;
      m.freeze = impactOf(key.fx, m.power ?? m.move.rules.power).freezeMs;
      m.onImpact(key.fx, m.impacts === 0, x, y);
      m.impacts += 1;
    }
  }
  camera.follow(m);
  if (m.ms >= m.end) {
    let held: Held | null = null;
    if (m.keep) {
      // the hold stays on: nobody is stood back up
      const s = pictures.pair ? pictures.sprite! : attacker.sprite!;
      const freeze = (u: CombatUnit): Frozen => {
        const p = u.sprite!;
        return { sprite: p, x: p.x, y: p.y, rotation: p.rotation, frame: p.frame.name, flip: p.flipX, depth: p.depth };
      };
      const men = pictures.pair ? null : [freeze(attacker), freeze(target)];
      held = {
        attacker,
        target,
        move: m.move.id,
        dir: m.dir,
        size: m.unit,
        x: s.x,
        floor: s.y,
        depth: s.depth,
        ms: 0,
        men,
      };
    } else {
      layers.unwrap(attacker);
      layers.untuck(attacker);
      layers.untuck(target);
      pictures.sprite?.setVisible(false);
      attacker.sprite!.setVisible(true);
      target.sprite!.setVisible(true);
    }
    return { held };
  }
  return null;
}
