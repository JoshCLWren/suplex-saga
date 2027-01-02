// Read-only developer receipts for real stage actions, deliberately absent from production.
import type { BattleScene } from '../BattleScene';
import type { CombatUnit } from '../battle/types';
import type { PlayOptions } from './types';
import type { Result } from '../../data/moveFile/move';

const LIMIT = 12;
function actor(unit: CombatUnit) {
  const s = unit.sprite;
  return {
    uid: unit.uid,
    name: unit.name,
    model: unit.appearance.model,
    team: unit.team,
    stance: unit.stance,
    stamina: unit.sta,
    turnStamina: unit.turnStamina ? { ...unit.turnStamina } : null,
    hp: unit.hp,
    groundY: unit.groundY ?? null,
    home: { x: unit.homeX, y: unit.homeY },
    sprite: s
      ? {
          x: s.x,
          y: s.y,
          poseFrame: s.frame?.name ?? null,
          flipX: s.flipX,
          visible: s.visible,
          alpha: s.alpha,
          depth: s.depth,
          scaleX: s.scaleX,
          scaleY: s.scaleY,
        }
      : null,
  };
}
type EventKind = 'start' | 'impact' | 'whiff' | 'held' | 'settled' | 'refused' | 'failed';
export class BattleDebugTrail {
  private events: ReturnType<BattleDebugTrail['event']>[] = [];
  constructor(private clock = () => performance.now()) {}
  private event(
    o: PlayOptions,
    kind: EventKind,
    start: number,
    pose?: Result['poses'][number],
    cue?: string,
    result?: Result
  ) {
    const now = this.clock();
    return {
      kind,
      moveId: o.move.id,
      outcome: o.outcome,
      atMs: Math.round(now),
      elapsedMs: Math.round(now - start),
      authoredEnds: result ? { attacker: result.attackerEnds, receiver: result.defenderEnds } : null,
      authoredPose: pose?.id ?? null,
      authoredPoseMs: pose ? Math.round(pose.seconds * 1000) : null,
      cue: cue ?? null,
      attacker: actor(o.attacker),
      receiver: actor(o.target),
    };
  }
  read() {
    return structuredClone(this.events);
  }
  async play<T extends boolean | 'no-room'>(
    o: PlayOptions,
    result: Result | undefined,
    run: (options: PlayOptions) => Promise<T>
  ): Promise<T> {
    const start = this.clock();
    const pose = (id: string | null | undefined) => result?.poses.find((p) => p.id === id);
    const add = (kind: EventKind, at?: Result['poses'][number], cue?: string) => {
      this.events.push(this.event(o, kind, start, at, cue, result));
      if (this.events.length > LIMIT) this.events.splice(0, this.events.length - LIMIT);
    };
    add('start', result?.poses[0]);
    const wrapped: PlayOptions = {
      ...o,
      onImpact: (...args) => {
        o.onImpact(...args);
        add('impact', pose(result?.impact?.pose), args[4] ?? args[0]);
      },
      onWhiff: (...args) => {
        o.onWhiff?.(...args);
        add('whiff', pose(result?.impact?.pose), args[0]);
      },
    };
    try {
      const played = await run(wrapped);
      const kept = Boolean(played === true && o.keep && o.outcome === 'land' && (!result || result.heldPose));
      if (played === true) add(kept ? 'held' : 'settled', kept ? pose(result?.heldPose) : result?.poses.at(-1));
      else add(played === 'no-room' ? 'refused' : 'failed');
      return played;
    } catch (e) {
      add('failed');
      throw e;
    }
  }
}

/** The current actor state is authoritative; stage events might precede the
 * match controller's own stance/status update, so label both separately. */
export function currentBattleDebug(b: BattleScene | undefined) {
  if (!b?.scene?.isActive() || !b.stage) return null;
  const state = (u: CombatUnit) => {
    const rest = b.children.list.find(
      (obj) => 'texture' in obj && (obj.texture as { key?: string })?.key === 'native_rest_' + u.uid
    );
    const picture = rest as typeof u.sprite | undefined;
    return {
      ...actor(u),
      // Sprite coordinates are gameplay world pixels; only report a physical
      // mat depth for a grounded unit whose anchor lies on that projection.
      matDepthMetres:
        u.sprite &&
        u.stance !== 'top' &&
        b.stage.ring.nativeDepth &&
        u.sprite.y >= b.stage.ring.top &&
        u.sprite.y <= b.stage.ring.bottom
          ? b.stage.ring.nativeDepth.at(u.sprite.y)
          : null,
      representedByNativePair: b.stage.representsUnit(u),
      capturedRest: picture
        ? {
            x: picture.x,
            y: picture.y,
            visible: picture.visible,
            depth: picture.depth,
            textureKey: picture.texture.key,
            flipX: picture.flipX,
          }
        : null,
    };
  };
  const r = b.stage.ring;
  return {
    match: { id: b.match.id, venue: b.match.venueName },
    phase: b.phase,
    exchange: b.exchange,
    totalTurns: b.totalTurns,
    activeUnitUid: b.activeUnitUid,
    log: b.logText,
    ring: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
    players: b.players.map(state),
    rivals: b.rivals.map(state),
    recentStageEvents: b.stage.debugHistory(),
  };
}
