import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));

vi.mock('../src/scenes/battle/effects', async (original) => ({
  ...(await original<typeof import('../src/scenes/battle/effects')>()),
  mouthOff: vi.fn(),
  showFloatingText: vi.fn(),
}));

import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { leave, setIdleExpression } from '../src/scenes/battle/posing';
import { missMove } from '../src/scenes/battle/strikes';
import { restoreFileEnds } from '../src/scenes/stage/fileEnds';
import shootingStar from '../moves/top_rope_shooting_star_press.json';
import camelClutch from '../moves/camel_clutch.json';
import { placeTeam, type Floor } from '../src/scenes/battle/placement';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import { MoveStage } from '../src/scenes/MoveStage';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { rig } from './support/rig';
import { readMove } from '../src/data/moveFile/check';
import { ModelMoves } from '../src/scenes/stage/modelMove';
import { POSE } from '../src/systems/paperDoll';

const floor: Floor = {
  w: 390,
  h: 844,
  visibleH: 500,
  topHudSafeY: 40,
  matLeftX: 8,
  matRightX: 382,
  matTopY: 400,
  matBottomY: 500,
  floorView: false,
  bounds: ARENA_RING_BOUNDS.arena_indie,
  bgLeft: -155,
  bgTop: 300,
  bgW: 700,
  bgH: 350,
};

function picture(x: number, y: number, visible = false) {
  return {
    x,
    y,
    visible,
    displayHeight: 118,
    frame: 83,
    angle: 0,
    rotation: 0,
    setVisible(value: boolean) {
      this.visible = value;
      return this;
    },
    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    },
    setFrame(frame: number) {
      this.frame = frame;
      return this;
    },
    setAngle(angle: number) {
      this.angle = angle;
      return this;
    },
    setFlipX() {
      return this;
    },
    setAlpha() {
      return this;
    },
    setScale() {
      return this;
    },
    setDepth() {
      return this;
    },
  };
}

function wrestler(uid: string, team: 'player' | 'rival', stance: 'up' | 'down' = 'up') {
  return {
    uid,
    team,
    stance,
    lieFace: 'up',
    activeSlot: 0,
    ko: false,
    onApron: false,
    heightScale: 1,
    visibleHeight: 118,
    homeX: 180,
    homeY: 450,
    hp: 150,
    maxHp: 150,
    momentum: 0,
    sta: 60,
    maxSta: 85,
    spriteKey: uid,
    sprite: picture(185, 444),
    shadow: picture(190, 446, true),
  };
}

function fixture() {
  const canvas = { width: 0, height: 0 };
  vi.stubGlobal('document', { createElement: () => canvas });
  const stage = Reflect.construct(ModelMoves, [
    { textures: { exists: () => false, addCanvas: vi.fn(), get: () => ({ refresh: vi.fn() }) } },
  ]);
  const attacker = wrestler('a', 'rival');
  const target = wrestler('b', 'player', 'down');
  const other = wrestler('third', 'player');
  const pair = picture(195, 450, true);
  const scene = {
    file: { attackerEnds: 'standing', defenderEnds: 'down', lieFaces: () => ({ attacker: 'up', defender: 'down' }) },
    draw: vi.fn(),
    dispose: vi.fn(),
  };
  const run = {
    o: { attacker, target, outcome: 'land' },
    strain: 0,
    clip: 0,
    scene: { ...scene, length: 0 },
    origin: 195,
    metre: 65,
    dir: 1,
    hips: { a: -0.2, b: 0.3 },
  };
  Reflect.set(stage, 'sprite', pair);
  const owns = (unit: unknown): boolean => Reflect.apply(Reflect.get(stage, 'representsUnit'), stage, [unit]);
  const relayout = (unit: ReturnType<typeof wrestler>) => {
    const bout = {
      phase: 'player_menu',
      match: {},
      outside: new Set<string>(),
      players: [target],
      rivals: [attacker],
      ringBox: { left: 8, right: 382, top: 400, bottom: 500 },
      stage: { representsUnit: owns },
    };
    Reflect.apply(placeTeam, undefined, [bout, floor, [unit], unit.team === 'player']);
  };
  return { stage, attacker, target, other, pair, run, scene, owns, relayout };
}

afterEach(() => vi.unstubAllGlobals());

describe('one visible body per wrestler while the native pair canvas owns them', () => {
  it('reproduces the actual static hold/HUD layout path, keeps rest poses and pair shadows intact, and does not redraw', () => {
    const { stage, attacker, target, other, pair, scene, run, owns, relayout } = fixture();
    Reflect.set(stage, 'held', run);
    expect(owns(attacker)).toBe(true);
    expect(owns(target)).toBe(true);
    expect(owns(other)).toBe(false);
    // The exact old finishTurn -> layoutArena -> placeTeam invocation at the hold menu.
    relayout(attacker);
    relayout(target);
    relayout(other);
    expect(pair.visible).toBe(true);
    for (const u of [attacker, target]) {
      expect(u.sprite.visible).toBe(false);
      expect([u.sprite.x, u.sprite.y, u.sprite.frame]).toEqual([185, 444, 83]);
      expect([u.shadow.x, u.shadow.y, u.shadow.visible]).toEqual([190, 446, true]);
    }
    expect(other.sprite.visible).toBe(true);
    expect(other.sprite.frame).toBe(POSE.IDLE);
    // If any later presentation path enables a hidden body, static hold reasserts ownership,
    // without asking the costly source renderer for another identical frame.
    attacker.sprite.setVisible(true);
    target.sprite.setVisible(true);
    Reflect.apply(stage.update, stage, [16, {}]);
    expect(attacker.sprite.visible).toBe(false);
    expect(target.sprite.visible).toBe(false);
    expect(scene.draw).not.toHaveBeenCalled();
  });

  it('owns both live actors in a typed miss, only the attacker in an old solo miss, and neither before the pair is shown', () => {
    const { stage, attacker, target, pair, run, owns, relayout } = fixture();
    Reflect.set(stage, 'now', { ...run, o: { ...run.o, outcome: 'dodge' } });
    expect(owns(attacker)).toBe(true);
    expect(owns(target)).toBe(true);
    relayout(attacker);
    relayout(target);
    expect(attacker.sprite.visible).toBe(false);
    expect(target.sprite.visible).toBe(false);
    Reflect.set(stage, 'now', { ...run, scene: { ...run.scene, file: undefined }, o: { ...run.o, outcome: 'dodge' } });
    expect(owns(attacker)).toBe(true);
    expect(owns(target)).toBe(false);
    relayout(target);
    expect(target.sprite.visible).toBe(true);
    pair.setVisible(false);
    expect(owns(attacker)).toBe(false);
    relayout(attacker);
    expect(attacker.sprite.visible).toBe(true);
  });

  it('releases both bodies once, restores authored ending frames, and allows normal layout after unlock', () => {
    const { stage, attacker, target, pair, run, scene, owns, relayout } = fixture();
    Reflect.set(stage, 'held', run);
    stage.unlock();
    stage.unlock();
    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(pair.visible).toBe(false);
    expect(owns(attacker)).toBe(false);
    expect(owns(target)).toBe(false);
    expect(attacker.sprite.visible).toBe(true);
    expect(target.sprite.visible).toBe(true);
    expect([attacker.sprite.frame, target.sprite.frame]).toEqual([POSE.IDLE, POSE.FACE_DOWN]);
    expect(target.lieFace).toBe('down');
    const registered = matchFiles.put(camelClutch);
    if (!registered.ok) throw Error(registered.problems.join('; '));
    try {
      Reflect.apply(leave, undefined, [target, matchSpec(registered.move)]);
      Reflect.apply(setIdleExpression, undefined, [target]);
      expect(target.lieFace).toBe('down');
      expect(target.sprite.frame).toBe(POSE.FACE_DOWN);
    } finally {
      matchFiles.remove(registered.move.id);
    }
    relayout(attacker);
    relayout(target);
    expect(attacker.sprite.visible).toBe(true);
    expect(target.sprite.visible).toBe(true);
    expect(target.sprite.frame).toBe(POSE.FACE_DOWN);
  });

  it('typed dive misses keep the sampled back-down ending rather than the legacy unconditional face-down crash', async () => {
    const { attacker, target } = fixture();
    const loaded = matchFiles.put(shootingStar);
    if (!loaded.ok) throw Error(loaded.problems.join('; '));
    try {
      // Native handoff supplied a supine attacker and prone defender. Do not overwrite the former with the legacy crash face.
      const bout = {
        match: {},
        stage: {
          play: async () =>
            Reflect.apply(restoreFileEnds, undefined, [
              { attackerEnds: 'down', defenderEnds: 'down', lieFaces: () => ({ attacker: 'up', defender: 'down' }) },
              attacker,
              target,
            ]),
        },
        emitSnapshot: vi.fn(),
      };
      await Reflect.apply(missMove, undefined, [
        bout,
        attacker,
        target,
        matchSpec(loaded.move),
        loaded.move.name,
        false,
      ]);
      expect(attacker.stance).toBe('down');
      expect(target.stance).toBe('down');
      expect(attacker.lieFace).toBe('up');
      expect(target.lieFace).toBe('down');
      Reflect.apply(setIdleExpression, undefined, [attacker]);
      Reflect.apply(setIdleExpression, undefined, [target]);
      expect(attacker.sprite.frame).toBe(POSE.FLAT);
      expect(target.sprite.frame).toBe(POSE.FACE_DOWN);
      expect(attacker.hp).toBeLessThan(150);
    } finally {
      matchFiles.remove(loaded.move.id);
    }
  });

  it('legacy leave still chooses the original belly or back picture', () => {
    const { target } = fixture();
    const legacy = { id: 'legacy-test', keys: [{ d: { p: 'onbelly' } }], rules: { leaves: 'down' } };
    Reflect.apply(leave, undefined, [target, legacy]);
    expect(target.lieFace).toBe('down');
    Reflect.apply(leave, undefined, [target, { ...legacy, keys: [{ d: { p: 'onback' } }] }]);
    expect(target.lieFace).toBe('up');
  });

  it('cancelled scene never resumes its held actors or keeps ownership', () => {
    const { stage, attacker, target, run, scene, owns } = fixture();
    Reflect.set(stage, 'held', run);
    stage.dispose();
    stage.dispose();
    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(owns(attacker)).toBe(false);
    expect(owns(target)).toBe(false);
    expect(attacker.sprite.visible).toBe(false);
    expect(target.sprite.visible).toBe(false);
    expect(target.lieFace).toBe('up');
  });
});

function nativeTail() {
  const f = fixture();
  const loaded = readMove(camelClutch);
  if (!loaded.ok) throw Error(loaded.problems.join('; '));
  const hit = loaded.move.results.find((r) => r.id === 'hit')!;
  const motion = filePlayback({ attacker: rig(), defender: rig() }, loaded.move, hit);
  const draw = vi.fn((ms: number) => {
    const { a, b } = motion.draw(ms);
    return { a: a[0], b: b[0], up: { a: a[1], b: b[1] } };
  });
  const originalResolve = vi.fn();
  const onImpact = vi.fn();
  const held = {
    ...f.run,
    o: { ...f.run.o, move: matchSpec(loaded.move), keep: true, onImpact },
    clip: motion.held!,
    ms: 0,
    floor: 450,
    impact: motion.impact!,
    resolve: originalResolve,
    scene: { ...f.scene, file: motion, length: motion.length, draw, keys: hit.poses.map((p) => p.seconds * 1000) },
    hips: draw(motion.held!),
  };
  draw.mockClear();
  Reflect.set(f.stage, 'held', held);
  const advance = (dt: number) => Reflect.apply(f.stage.update, f.stage, [dt, { focus: vi.fn() }]);
  return { ...f, motion, draw, originalResolve, onImpact, advance };
}

describe('resume only the authored native hold release tail', () => {
  it('joins repeated unlock, plays named release keys once, keeps pair ownership, and resolves only after the end', async () => {
    const f = nativeTail();
    expect(f.motion.held).toBe(1480);
    expect(f.motion.length).toBe(1940);
    const pending = f.stage.unlock();
    expect(pending).toBeInstanceOf(Promise);
    expect(f.stage.unlock()).toBe(pending);
    expect(f.stage.playing).toBe(true);
    expect(f.owns(f.target)).toBe(true);
    const done = vi.fn();
    void pending?.then(done);
    f.advance(100);
    f.relayout(f.target);
    expect(f.target.sprite.visible).toBe(false);
    expect(f.scene.dispose).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    f.advance(250);
    f.advance(250);
    f.advance(250);
    await pending;
    expect(f.draw.mock.calls.map(([ms]) => ms)).toEqual([1580, 1830, 1940]);
    expect(f.originalResolve).not.toHaveBeenCalled();
    expect(f.onImpact).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    expect(f.scene.dispose).toHaveBeenCalledTimes(1);
    expect(f.stage.playing).toBe(false);
    expect(f.target.lieFace).toBe('down');
    expect(f.target.sprite.frame).toBe(POSE.FACE_DOWN);
    expect(f.target.sprite.visible).toBe(true);
    expect(f.stage.unlock()).toBeUndefined();
  });

  it('fast unlock finishes once; canceled scene abandons pending next action without another frame', async () => {
    const f = nativeTail();
    const pending = f.stage.unlock();
    expect(f.stage.unlock(true)).toBe(pending);
    await pending;
    expect(f.draw).not.toHaveBeenCalled();
    expect(f.scene.dispose).toHaveBeenCalledTimes(1);
    expect(f.stage.playing).toBe(false);
    const canceled = nativeTail();
    const continuation = vi.fn();
    void canceled.stage.unlock()?.then(continuation);
    canceled.advance(100);
    canceled.stage.dispose();
    canceled.stage.dispose();
    canceled.advance(250);
    await Promise.resolve();
    expect(canceled.draw).toHaveBeenCalledTimes(1);
    expect(canceled.scene.dispose).toHaveBeenCalledTimes(1);
    expect(continuation).not.toHaveBeenCalled();
    expect(canceled.owns(canceled.target)).toBe(false);
  });

  it('the next MoveStage.play waits for the single native release before allocating another pair', async () => {
    const f = nativeTail();
    const play = vi.fn(async () => true);
    const next = Reflect.apply(
      MoveStage.prototype.play,
      { unlock: () => f.stage.unlock(), models: { takes: () => true, play } },
      [{ move: { id: 'legacy-next' } }]
    );
    expect(play).not.toHaveBeenCalled();
    f.advance(250);
    expect(play).not.toHaveBeenCalled();
    f.advance(250);
    await next;
    expect(play).toHaveBeenCalledTimes(1);
    expect(f.onImpact).not.toHaveBeenCalled();
    expect(f.originalResolve).not.toHaveBeenCalled();
  });
});
