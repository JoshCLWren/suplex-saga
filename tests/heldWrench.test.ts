import { afterEach, expect, test, vi } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { matchSpec } from '../src/data/moveFile/catalogue';
import { ModelMoves } from '../src/scenes/stage/modelMove';
import { startWrench, updateWrench, type WrenchState } from '../src/scenes/stage/heldWrench';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { editOutcome, heldLoopChoices } from '../tools/moves/editorOutcome';
import { editKeyMetadata } from '../tools/moves/editorKeyMetadata';
import { markImpact, removeKey } from '../tools/moves/editorTimeline';
import { readEditableMove } from '../tools/moves/editorDraftRead';
import camelClutch from '../moves/camel_clutch.json';
import { rig } from './support/rig';

function legacy() {
  const loaded = readMove(camelClutch);
  if (!loaded.ok) throw Error(loaded.problems.join('; '));
  const doc = structuredClone(loaded.move);
  const hit = doc.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('fixture needs the hit outcome');
  delete hit.heldLoopFrom;
  hit.poses = hit.poses.filter((p) => p.id !== 'wrench_relaxed');
  return { doc, hit };
}

function authored() {
  const { doc, hit } = legacy();
  const held = hit.poses.find((p) => p.id === hit.heldPose);
  if (!held) throw Error('fixture needs the held key');
  const relax = structuredClone(held);
  relax.id = 'relax';
  relax.seconds = 1.1;
  relax.attacker.chest.bend += 4;
  relax.defender.head.nod += 6;
  hit.poses.splice(hit.poses.indexOf(held), 0, relax);
  doc.status = 'draft';
  return { doc, hit };
}

test('legacy files without the optional field remain valid; a named wrench interval must be inside the locked hit', () => {
  expect(readMove(legacy().doc).ok).toBe(true);
  const { doc, hit } = authored();
  expect(heldLoopChoices(doc, hit)).toEqual(['relax']);
  hit.heldLoopFrom = 'relax';
  expect(readMove(doc).ok).toBe(true);
  for (const name of ['missing', 'tableau', 'hold', 'release', 'ready']) {
    hit.heldLoopFrom = name;
    expect(readMove(doc)).toMatchObject({ ok: false });
  }
  hit.heldLoopFrom = 'relax';
  const saved = hit.heldPose;
  hit.heldPose = null;
  expect(readMove(doc).ok).toBe(false);
  hit.heldPose = saved;
  const miss = doc.results.find((r) => r.id === 'miss')!;
  miss.heldLoopFrom = 'relax';
  expect(readMove(doc).ok).toBe(false);
  delete miss.heldLoopFrom;
  doc.category = 'ground';
  expect(readMove(doc).ok).toBe(false);
});

test('shipped Ready Camel Clutch contains the tested locked wrench interval', () => {
  const loaded = readMove(camelClutch);
  if (!loaded.ok) throw Error(loaded.problems.join('; '));
  const { move } = loaded;
  const hit = move.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('fixture needs the hit outcome');
  expect(move.status).toBe('ready');
  expect(hit.heldLoopFrom).toBe('wrench_relaxed');
  expect(heldLoopChoices(move, hit)).toEqual(['wrench_relaxed']);
  const motion = filePlayback({ attacker: rig(), defender: rig() }, move, hit);
  expect(motion.heldLoopFrom).toBe(1100);
  expect(motion.held).toBe(1480);
  expect(motion.length).toBe(1940);
});

test('editor only accepts eligible keys, retains optional data on rename and protects against deleting or moving bounds', () => {
  const { doc } = authored();
  const next = editOutcome(doc, 'hit', { kind: 'heldLoopFrom', pose: 'relax' });
  expect(readEditableMove(next)).toMatchObject({ ok: true, warnings: [] });
  expect(() => editOutcome(next, 'hit', { kind: 'heldLoopFrom', pose: 'tableau' })).toThrow(/already-locked/);
  expect(() => markImpact(next, 'hit', 'relax')).toThrow(/Clear or change/);
  expect(() => editOutcome(next, 'hit', { kind: 'held', pose: null })).toThrow(/Clear or change/);
  expect(() => removeKey(next, 'hit', 'relax')).toThrow(/wrench-loop/);
  const renamed = editKeyMetadata(next, 'hit', 'relax', 'ease_back', 'smooth');
  expect(renamed.results[0].heldLoopFrom).toBe('ease_back');
  expect(readMove(renamed).ok).toBe(true);
  const cleared = editOutcome(renamed, 'hit', { kind: 'heldLoopFrom', pose: null });
  expect(cleared.results[0].heldLoopFrom).toBeUndefined();
  expect(removeKey(cleared, 'hit', 'ease_back').results[0].poses).toHaveLength(doc.results[0].poses.length - 1);
});

function simulation() {
  const { doc, hit } = authored();
  hit.heldLoopFrom = 'relax';
  const motion = filePlayback({ attacker: rig(), defender: rig() }, doc, hit);
  return { motion, doc, hit };
}

test('bounded action-only clock samples a single reverse-forward cycle, restarts from the displayed sample and stays idle', () => {
  const { motion } = simulation();
  expect(motion.heldLoopFrom).toBe(1100);
  expect(motion.held).toBe(1480);
  const state: WrenchState = {
    clip: 1480,
    metre: 65,
    strain: 0,
    scene: { file: motion, keys: [900, 1100, 1250, 1480, 1940] },
  };
  const draws: number[] = [];
  const draw = () => {
    draws.push(state.clip);
    return true;
  };
  expect(updateWrench(state, 200, draw)).toBe(false);
  startWrench(state, 1040);
  expect(updateWrench(state, 16, draw)).toBe(false);
  updateWrench(state, 250, draw);
  expect(state.clip).toBeCloseTo(1214);
  startWrench(state, 1040);
  for (let i = 0; i < 10; i++) updateWrench(state, 250, draw);
  expect(draws).toEqual([1214, 1100, 1480]);
  expect(state.wrench).toBeUndefined();
  expect(updateWrench(state, 250, draw)).toBe(false);
  startWrench(state, 1040);
  updateWrench(state, 250, draw);
  expect(state.clip).toBeCloseTo(1230);
});

test('dense authored keys and 250ms frames finish by the strain deadline rather than stalling across turns', () => {
  const { motion } = simulation();
  const state: WrenchState = {
    clip: 1480,
    metre: 65,
    strain: 0,
    scene: { file: { ...motion, heldLoopFrom: 980 }, keys: Array.from({ length: 16 }, (_, i) => 980 + (500 * i) / 15) },
  };
  const samples: number[] = [];
  const draw = () => {
    samples.push(state.clip);
    return true;
  };
  startWrench(state, 1040);
  for (let elapsed = 250; elapsed <= 1000; elapsed += 250) updateWrench(state, 250, draw);
  expect(samples).toContain(980);
  expect(samples.at(-1)).toBe(1480);
  expect(samples.length).toBeLessThanOrEqual(4);
  expect(state.wrench).toBeUndefined();
  expect(updateWrench(state, 250, draw)).toBe(false);
  startWrench(state, 1040);
  updateWrench(state, 250, draw);
  expect(state.clip).toBeLessThan(1480);
});

test('without a loop, strain still draws static pose shake then becomes idle', () => {
  const state: WrenchState = { clip: 1480, strain: 0, metre: 65, scene: {} };
  const show = vi.fn(() => true);
  startWrench(state, 100);
  updateWrench(state, 16, show);
  expect(show).toHaveBeenCalledTimes(1);
  expect(state.clip).toBe(1480);
  updateWrench(state, 100, show);
  expect(show).toHaveBeenLastCalledWith(0);
  expect(updateWrench(state, 100, show)).toBe(false);
});

function sprite(visible = false) {
  return {
    x: 180,
    y: 450,
    frame: 0,
    visible,
    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    },
    setVisible(v: boolean) {
      this.visible = v;
      return this;
    },
    setFrame(n: number) {
      this.frame = n;
      return this;
    },
    setAngle() {
      return this;
    },
    setScale() {
      return this;
    },
    setFlipX() {
      return this;
    },
    setDepth() {
      return this;
    },
  };
}
function stageFixture() {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0 }) });
  const canvas = sprite(true);
  const stage = Reflect.construct(ModelMoves, [
    { textures: { exists: () => false, addCanvas: vi.fn(), get: () => ({ refresh: vi.fn() }) } },
  ]);
  Reflect.set(stage, 'sprite', canvas);
  const { motion, doc, hit } = simulation();
  const attacker = { sprite: sprite(), lieFace: 'up' };
  const target = { sprite: sprite(), lieFace: 'up' };
  const onImpact = vi.fn(),
    originalResolve = vi.fn(),
    dispose = vi.fn();
  const draw = vi.fn((ms: number) => {
    const { a, b } = motion.draw(ms);
    return { a: a[0], b: b[0], up: { a: a[1], b: b[1] } };
  });
  const held = {
    strain: 0,
    clip: 1480,
    origin: 195,
    metre: 65,
    dir: 1,
    floor: 450,
    ms: 0,
    hips: draw(1480),
    impact: 600,
    landed: true,
    resolve: originalResolve,
    o: { attacker, target, outcome: 'land', keep: true, move: matchSpec(doc), onImpact },
    scene: { file: motion, length: motion.length, draw, dispose, keys: hit.poses.map((p) => p.seconds * 1000) },
  };
  draw.mockClear();
  Reflect.set(stage, 'held', held);
  const advance = (dt: number) => Reflect.apply(stage.update, stage, [dt, { focus: vi.fn() }]);
  return { stage, canvas, held, attacker, target, advance, draw, onImpact, originalResolve, dispose };
}

afterEach(() => vi.unstubAllGlobals());

test('actual ModelMoves releases from displayed mid-wrench sample, re-enters held key, settles once without impact or old turn', async () => {
  const f = stageFixture();
  f.stage.strain(1040);
  f.advance(100);
  expect(f.held.clip).toBe(1380);
  expect(f.canvas.visible).toBe(true);
  expect(f.attacker.sprite.visible).toBe(false);
  expect(f.target.sprite.visible).toBe(false);
  const release = f.stage.unlock();
  expect(f.stage.unlock()).toBe(release);
  const done = vi.fn();
  void release.then(done);
  f.advance(250);
  expect(f.draw.mock.calls.map(([t]) => t)).toEqual([1380, 1480]);
  expect(done).not.toHaveBeenCalled();
  f.advance(250);
  f.advance(250);
  await release;
  expect(f.draw.mock.calls.map(([t]) => t)).toEqual([1380, 1480, 1730, 1940]);
  expect(f.onImpact).not.toHaveBeenCalled();
  expect(f.originalResolve).not.toHaveBeenCalled();
  expect(f.dispose).toHaveBeenCalledOnce();
  expect(done).toHaveBeenCalledOnce();
  expect(f.canvas.visible).toBe(false);
  expect(f.attacker.sprite.visible).toBe(true);
  expect(f.target.sprite.visible).toBe(true);
});

test('fast release or scene shutdown stops an active wrench without continuing the old turn', () => {
  const f = stageFixture();
  f.stage.strain(1040);
  f.advance(100);
  f.stage.unlock(true);
  f.advance(250);
  expect(f.draw).toHaveBeenCalledOnce();
  expect(f.dispose).toHaveBeenCalledOnce();
  expect(f.onImpact).not.toHaveBeenCalled();
  const g = stageFixture();
  g.stage.strain(1040);
  g.advance(100);
  g.stage.dispose();
  g.advance(250);
  expect(g.draw).toHaveBeenCalledOnce();
  expect(g.dispose).toHaveBeenCalledOnce();
  expect(g.originalResolve).not.toHaveBeenCalled();
});

test('failed held draws roll back mid-cycle and final completion, and retry exact samples', () => {
  const { motion } = simulation();
  const h: WrenchState = { clip: 1480, metre: 65, strain: 0, scene: { file: motion } };
  const success = vi.fn(() => true);
  const fail = vi.fn(() => false);
  startWrench(h, 1040);
  updateWrench(h, 16, success);
  const before = structuredClone(h.wrench);
  expect(updateWrench(h, 250, fail)).toBe(false);
  expect(h.clip).toBe(1480);
  expect(h.wrench).toEqual(before);
  expect(updateWrench(h, 250, success)).toBe(true);
  expect(h.clip).toBe(1214);
  updateWrench(h, 250, success);
  expect(h.clip).toBe(1100);
  const endPending = structuredClone(h.wrench);
  expect(updateWrench(h, 250, fail)).toBe(false);
  expect(h.clip).toBe(1100);
  expect(h.wrench).toEqual(endPending);
  expect(updateWrench(h, 250, success)).toBe(true);
  expect(h.clip).toBe(1480);
  expect(h.wrench).toBeUndefined();
  expect(updateWrench(h, 250, success)).toBe(false);
});

test('failed static shake does not consume strain time, even on its final draw', () => {
  const h: WrenchState = { clip: 1480, metre: 65, strain: 0, scene: {} };
  startWrench(h, 100);
  expect(updateWrench(h, 50, () => false)).toBe(false);
  expect(h.strain).toBe(100);
  expect(updateWrench(h, 50, () => true)).toBe(true);
  expect(h.strain).toBe(50);
  expect(updateWrench(h, 100, () => false)).toBe(false);
  expect(h.strain).toBe(50);
  expect(updateWrench(h, 100, () => true)).toBe(true);
  expect(h.strain).toBe(0);
});

test('ModelMoves release after a failed held draw continues from the last visible sample', async () => {
  const f = stageFixture();
  f.stage.strain(1040);
  f.advance(100);
  expect(f.held.clip).toBe(1380);
  const before = structuredClone(Reflect.get(f.held, 'wrench'));
  const show = Reflect.get(f.stage, 'show');
  Reflect.set(f.stage, 'show', () => false);
  f.advance(250);
  expect(f.held.clip).toBe(1380);
  expect(Reflect.get(f.held, 'wrench')).toEqual(before);
  Reflect.set(f.stage, 'show', show);
  const release = f.stage.unlock();
  for (let i = 0; i < 4; i++) f.advance(250);
  await release;
  expect(f.draw.mock.calls.map(([t]) => t)).toEqual([1380, 1480, 1730, 1940]);
  expect(f.onImpact).not.toHaveBeenCalled();
  expect(f.originalResolve).not.toHaveBeenCalled();
  expect(f.dispose).toHaveBeenCalledOnce();
});
