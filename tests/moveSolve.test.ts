import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { bodyOf, measureFast } from '../tools/moves/fastPenetration';
import { measurePenetration } from '../tools/moves/penetration';
import { geometrySample } from '../tools/moves/physicalRegions';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { readMove } from '../src/data/moveFile/check';
import { defaultOptions, preflightModel, type PreflightModel } from '../tools/moves/preflightCore';
import { better, evaluate, type Scene } from '../tools/moves/solveCost';
import { axesMatrix, sizesOf, stageOne, toAuthoring, type Applied } from '../tools/moves/solveMove';
import { applyEdits, editable, merge, read, spill, type Var } from '../tools/moves/solveVars';

// The pose solver (Josh, Jan 1 2027). Unit cases cover the edits it may make; one real-model case sinks a downed
// man into the mat and checks that stage 1 lifts him back within the gate's own limits without touching anything else.
vi.setConfig({ testTimeout: 300000 });
type Json = any;
const control = (): Json => JSON.parse(readFileSync('tests/fixtures/preflight/preflight_control_resting.json', 'utf8'));
const sizes = { attacker: 'medium', defender: 'medium' };
const v = (
  pose: number,
  part: Var['part'] = 'root',
  axis: Var['axis'] = 'up',
  role: Var['role'] = 'defender'
): Var => ({
  role,
  pose,
  part,
  axis,
});

describe('edits', () => {
  test('a shift changes only the named number, on a copy', () => {
    const json = control();
    const id = json.results[0].id;
    const was = read(json, id, v(0), sizes)!;
    const out = applyEdits(json, id, [{ v: v(0), delta: 0.0123 }], sizes)!;
    expect(read(out, id, v(0), sizes)).toBeCloseTo(was + 0.0123, 4);
    expect(read(json, id, v(0), sizes)).toBe(was);
  });
  test('a field that is not a fixed place in space is not editable, and refuses the whole edit', () => {
    const json = control();
    const id = json.results[0].id;
    const man = json.results[0].poses[0].defender;
    man.leftHand.target = { kind: 'relaxed' };
    expect(editable(json, id, v(0, 'leftHand', 'up'), sizes)).toBe(false);
    expect(applyEdits(json, id, [{ v: v(0, 'leftHand', 'up'), delta: 0.01 }], sizes)).toBeUndefined();
  });
  test('merge keeps the larger move of one variable, never a sum', () => {
    expect(
      merge([
        { v: v(1), delta: 0.02 },
        { v: v(1), delta: 0.03 },
      ])
    ).toEqual([{ v: v(1), delta: 0.03 }]);
  });
  test('spill gives neighbours half, and leaves keys that have their own edit', () => {
    const out = spill(
      [
        { v: v(1), delta: 0.04 },
        { v: v(2), delta: 0.04 },
      ],
      4
    );
    expect(out.find((e) => e.v.pose === 0)?.delta).toBeCloseTo(0.02);
    expect(out.find((e) => e.v.pose === 3)?.delta).toBeCloseTo(0.02);
    expect(out.find((e) => e.v.pose === 2)?.delta).toBe(0.04);
    expect(out).toHaveLength(4);
  });
  test('the axes conversion inverts an orthonormal matrix', () => {
    const m = [
      [0, 0, 1],
      [0, 1, 0],
      [-1, 0, 0],
    ];
    const out = toAuthoring(m, [0.3, 0.1, -0.2]);
    [0.2, 0.1, 0.3].forEach((x, i) => expect(out[i]).toBeCloseTo(x));
  });
});

describe('stage 1 on the real models', () => {
  let scene: Scene;
  beforeAll(async () => {
    const models = { kojiro: await preflightModel('kojiro-sakamoto'), tane: await preflightModel('tane-whakatau') };
    const cast = (a: PreflightModel, b: PreflightModel, ids: [string, string]) => ({
      ids: { attacker: ids[0], defender: ids[1] },
      models: { attacker: a, defender: b },
    });
    scene = {
      castings: [
        cast(models.kojiro, models.tane, ['kojiro-sakamoto', 'tane-whakatau']),
        cast(models.tane, models.kojiro, ['tane-whakatau', 'kojiro-sakamoto']),
      ],
      options: defaultOptions(),
    };
  });

  test('the sizes come from the attacker and defender models of the first casting', () => {
    expect(Object.keys(sizesOf(scene)).sort()).toEqual(['attacker', 'defender']);
  });
  test('the calibrated axes are orthogonal', () => {
    const json = control();
    const m = axesMatrix(scene, json, json.results[0].id, sizes);
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const dot = [0, 1, 2].reduce((s, r) => s + m[r][a] * m[r][b], 0);
        if (a !== b) expect(dot).toBeCloseTo(0, 1);
        else expect(dot).toBeGreaterThan(0.5);
      }
  });
  test('a downed man sunk 15 cm is lifted back by stage 1, and the attacker does not move', () => {
    const json = control();
    json.id = 'solve_probe';
    json.sizeOverrides = [];
    const id = json.results[0].id;
    json.results[0].poses.forEach((p: Json) => (p.defender.hips.up -= 0.15));
    const before = evaluate(json, id, scene, { penetration: false })!;
    expect(before.cost).toBeGreaterThan(0);
    const applied: Applied[] = [];
    const out = stageOne(scene, json, id, () => {}, applied);
    const after = evaluate(out, id, scene, { penetration: false })!;
    expect(after.cost).toBe(0);
    expect(better(after, before)).toBe(true);
    expect(applied.length).toBeGreaterThan(0);
    // The attacker is untouched: the correction lifts the downed man and the limbs he carries with him.
    json.results[0].poses.forEach((p: Json, k: number) => expect(out.results[0].poses[k].attacker).toEqual(p.attacker));
  });

  test('the fast penetration reading equals the slow one at moved poses (a refitted tree did not)', () => {
    const json = JSON.parse(readFileSync('moves/anchor_armbar.json', 'utf8'));
    const read = readMove(json);
    if (!read.ok) throw Error('anchor_armbar must pass the schema');
    const result = read.move.results[0];
    const { attacker, defender } = scene.castings[0].models;
    const player = filePlayback(
      { attacker: attacker.physical.skeleton, defender: defender.physical.skeleton },
      read.move,
      result
    );
    const a = bodyOf(attacker.physical.meshes),
      d = bodyOf(defender.physical.meshes);
    const key = (r: any) => `${r.attacker}|${r.defender}|${r.crossings}|${r.penetrating}|${r.depth.toFixed(5)}`;
    for (const id of ['capture', 'leg_over', 'held']) {
      player.draw(result.poses.find((p) => p.id === id)!.seconds * 1000);
      const slow: any = measurePenetration(
        {
          attacker: geometrySample(attacker.physical.meshes, true, true),
          defender: geometrySample(defender.physical.meshes, true, true),
        },
        []
      );
      a.update();
      d.update();
      const fast: any = measureFast(a, d, []);
      expect(fast.status).toBe(slow.status);
      expect(fast.regions.map(key).sort()).toEqual(slow.regions.map(key).sort());
    }
  });
});
