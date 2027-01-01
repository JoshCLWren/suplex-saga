import { describe, expect, it, test } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { MoveCatalogue, matchSpec, resultOf } from '../src/data/moveFile/catalogue';
import { filePlayback, fileCombatContext, willKnockOutAtImpact } from '../src/scenes/three/fromFile/matchPlayback';
import { length, sub } from '../src/data/moveFile/vec';
import { rig } from './support/rig';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { momentAt } from '../src/data/moveFile/sample';
import { readMove } from '../src/data/moveFile/check';
import { restoreFileEnds } from '../src/scenes/stage/fileEnds';
import { POSE } from '../src/systems/paperDoll';
import { whyNot } from '../src/systems/moveRules';
import bodySlam from './fixtures/legacy-grapple-ready.json';

const checked = readMove({ ...bodySlam, status: 'ready', id: 'owner_slam', name: 'Owner Slam' });
if (!checked.ok) throw Error(checked.problems.join('; '));
const move = checked.move;

describe('moves shipped or imported into a match', () => {
  it('loads the actual folder by id, including hidden legacy drafts, not the schema', () => {
    const catalogue = new MoveCatalogue();
    const expectedReady: string[] = [];
    for (const f of readdirSync('moves').filter((f) => f.endsWith('.json') && f !== 'move.schema.json')) {
      const read = catalogue.put(JSON.parse(readFileSync('moves/' + f, 'utf8')), f);
      if (!read.ok) throw Error(f + ': ' + read.problems.join('; '));
      if (read.move.status === 'ready') expectedReady.push(read.move.id);
      else
        expect(
          catalogue.ready().some((m) => m.id === read.move.id),
          f
        ).toBe(false);
    }
    expect(
      catalogue
        .ready()
        .map((m) => m.id)
        .sort()
    ).toEqual(expectedReady.sort());
    for (const ready of catalogue.ready())
      for (const outcome of ['land', 'dodge', 'block'] as const)
        expect(resultOf(ready, outcome)?.poses.length, ready.id + ' ' + outcome).toBeGreaterThan(0);
  });
  it('imports ready moves by id, replaces them with drafts and keeps prior state if invalid', () => {
    const c = new MoveCatalogue();
    expect(c.put(move).ok).toBe(true);
    expect(c.ready().map((m) => m.name)).toEqual(['Owner Slam']);
    expect(c.put({ ...move, rules: { ...move.rules, foe: [] } }).ok).toBe(false);
    expect(c.put({ ...move, results: [], sizeOverrides: [] }).ok).toBe(false);
    expect(c.put(move, 'different.json').ok).toBe(false);
    expect(c.ready()).toEqual([move]);
    expect(c.put({ ...move, status: 'draft' }).ok).toBe(true);
    expect(c.ready()).toHaveLength(0);
  });
  it.each(['empty', 'hit-only'])('rejects an incomplete Ready import for a %s move, not its Draft', (kind) => {
    const c = new MoveCatalogue();
    const draft = {
      ...move,
      status: 'draft',
      results: kind === 'empty' ? [] : move.results.filter((r) => r.id === 'hit'),
      sizeOverrides: kind === 'empty' ? [] : move.sizeOverrides.filter((o) => o.result === 'hit'),
    };
    const read = c.put(draft);
    if (!read.ok) throw Error(read.problems.join('; '));
    expect(read.move.status).toBe('draft');
    expect(c.put({ ...read.move, status: 'ready' }).ok).toBe(false);
    expect(c.get(read.move.id)).toEqual(read.move);
    expect(c.ready()).toEqual([]);
  });
  it('takes name, price, conditions, category, power and ending from the file', () => {
    const m = matchSpec(move);
    expect(m.name).toBe(move.name);
    expect(m.keys).toEqual([]);
    expect(m.rules.power).toBe(move.rules.power);
    expect(
      whyNot(
        m,
        { sta: 0, maxSta: 100, momentum: 0, onTop: false, injury: null },
        { stance: 'up', staRatio: 0, hpRatio: 0 }
      )
    ).not.toBe(null);
  });
  for (const outcome of ['land', 'dodge', 'block'] as const)
    it('poses both skeletons from the ' + outcome + ' result at its own times', () => {
      const r = resultOf(move, outcome);
      if (!r) throw Error('Missing result');
      const adapt = () => filePlayback({ attacker: rig(), defender: rig() }, move, r);
      const forward = adapt();
      const mid = forward.length * 0.433;
      forward.draw(0);
      forward.draw(mid / 2);
      expect(forward.draw(mid)).toEqual(adapt().draw(mid));
      expect(forward.draw(0)).toEqual(adapt().draw(0));
      expect(forward.length).toBe(r.poses.at(-1)!.seconds * 1000);
      expect(forward.impact).toBe(r.impact ? r.poses.find((p) => p.id === r.impact?.pose)!.seconds * 1000 : undefined);
      expect(forward.draw(forward.length)).not.toEqual(forward.draw(0));
    });
});

test('only actual brawl knockout is scheduled at the hit, not ordinary damage or a locked hold', () => {
  const brawl = { areaMatchType: 'supermarket_brawl' } satisfies Parameters<typeof willKnockOutAtImpact>[0];
  expect(willKnockOutAtImpact({}, 7, 9, false)).toBe(false);
  expect(willKnockOutAtImpact(brawl, 7, 9, true)).toBe(false);
  expect(willKnockOutAtImpact(brawl, 10, 9, false)).toBe(false);
  expect(willKnockOutAtImpact(brawl, 7, 9, false)).toBe(true);
  const hit = resultOf(move, 'land');
  const miss = resultOf(move, 'dodge');
  if (!hit || !miss) throw Error('Missing outcomes');
  expect(fileCombatContext(hit)).toEqual({ outColdAt: {} });
  expect(fileCombatContext(hit, { attackerOutCold: true, defenderOutCold: true })).toEqual({
    outColdAt: { attacker: 0, defender: 0 },
  });
  expect(fileCombatContext(hit, { defenderKnockout: true }).outColdAt?.defender).toBe(
    hit.poses.find((p) => p.id === hit.impact?.pose)?.seconds
  );
  expect(fileCombatContext(miss, { defenderKnockout: true })).toEqual({ outColdAt: {} });
});

test('a file outcome ending with the attacker down restores his real flat frame instead of standing', () => {
  const r = resultOf(move, 'land');
  if (!r) throw Error('Missing hit');
  const outcome = structuredClone(r);
  outcome.attackerEnds = 'down';
  outcome.defenderEnds = 'standing';
  const motion = filePlayback({ attacker: rig(), defender: rig() }, move, outcome);
  motion.draw(motion.length);
  const sprite = () => ({
    angle: 30,
    frame: Number(POSE.STRIKE),
    setAngle(angle: number) {
      this.angle = angle;
    },
    setFrame(frame: number) {
      this.frame = frame;
    },
  });
  const a = sprite(),
    d = sprite();
  restoreFileEnds(motion, { sprite: a, lieFace: 'down' }, { sprite: d, lieFace: 'up' });
  expect(a.frame).toBe(POSE.SIDE_DOWN);
  expect(d.frame).toBe(POSE.IDLE);
  expect([a.angle, d.angle]).toEqual([0, 0]);
});

test('game dispatch stays identical before actual knockout and folds only its unconscious defender afterwards', () => {
  const r = resultOf(move, 'land');
  if (!r) throw Error('Missing hit');
  const outcome = structuredClone(r);
  const first = structuredClone(outcome.poses[0]);
  first.defender.chest = { bend: 0, side: 0, twist: 0 };
  first.defender.head = { nod: 0, turn: 0 };
  first.defender.leftHand.target = { kind: 'relaxed' };
  first.defender.rightHand.target = { kind: 'relaxed' };
  first.defender.rightFoot.target = { kind: 'relaxed' };
  outcome.poses = [
    first,
    { ...structuredClone(first), seconds: 0.5, id: 'impact' },
    { ...structuredClone(first), seconds: 1, id: 'end' },
  ];
  outcome.impact = { pose: 'impact', sound: 'hit' };
  const alive = { attacker: rig(), defender: rig() };
  const cold = { attacker: rig(), defender: rig() };
  const normal = filePlayback(alive, move, outcome);
  const knockout = filePlayback(cold, move, outcome, { defenderKnockout: true });
  normal.draw(300);
  knockout.draw(300);
  expect(cold.defender.at('Head')).toEqual(alive.defender.at('Head'));
  normal.draw(900);
  knockout.draw(900);
  expect(length(sub(cold.defender.at('Head'), alive.defender.at('Head')))).toBeGreaterThan(0.1);
  expect(cold.attacker.at('Head')).toEqual(alive.attacker.at('Head'));
  expect(length(sub(cold.defender.at('foot_l'), alive.defender.at('foot_l')))).toBeLessThan(1e-6);
  knockout.draw(300);
  normal.draw(300);
  expect(cold.defender.at('Head')).toEqual(alive.defender.at('Head'));
});

test('conscious loose wrists stay braced at intermediate render times, without changing true KO or scrub determinism', () => {
  const hit = resultOf(move, 'land');
  if (!hit) throw Error('Missing hit');
  const outcome = structuredClone(hit);
  const p = structuredClone(outcome.poses[0]);
  p.defender.hips.up = 1.45;
  p.defender.chest = { bend: 0, side: 0, twist: 0 };
  p.defender.head = { nod: 0, turn: 0 };
  for (const limb of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const)
    p.defender[limb].target = { kind: 'relaxed' };
  const end = structuredClone(p);
  end.defender.hips.forward += 0.55;
  end.defender.facing += 30;
  outcome.poses = [
    { ...p, id: 'start', seconds: 0 },
    { ...end, id: 'impact', seconds: 0.15 },
    { ...structuredClone(end), id: 'end', seconds: 0.8 },
  ];
  outcome.impact = { pose: 'impact', sound: 'hit' };
  const make = () => ({ attacker: rig(), defender: rig() });
  const awake = make(),
    cold = make(),
    rest = make();
  const normal = filePlayback(awake, move, outcome);
  const dead = filePlayback(cold, move, outcome, { defenderOutCold: true });
  let longestCold = 0;
  for (let n = 0; n <= 96; n++) {
    const t = n / 120;
    poseMen(rest, momentAt(move, outcome, t, 'medium', 'medium'), move.category);
    normal.draw(t * 1000);
    dead.draw(t * 1000);
    const departure = length(sub(awake.defender.at('hand_l'), rest.defender.at('hand_l')));
    expect(departure, 'seconds ' + t).toBeLessThanOrEqual(0.100001);
    longestCold = Math.max(longestCold, length(sub(cold.defender.at('hand_l'), rest.defender.at('hand_l'))));
  }
  expect(longestCold).toBeGreaterThan(0.2);
  for (const t of [50, 75, 83.33333333333333, 120, 740]) {
    normal.draw(t);
    const expected = awake.defender.at('hand_l');
    normal.draw(800);
    normal.draw(t);
    expect(awake.defender.at('hand_l')).toEqual(expected);
    const fresh = make();
    filePlayback(fresh, move, outcome).draw(t);
    expect(fresh.defender.at('hand_l')).toEqual(expected);
  }
});

describe('native downed orientation comes from the last drawn torso, not the result label', () => {
  for (const [id, outcomes, role] of [
    ['camel_clutch', ['hit', 'miss', 'blocked'], 'defender'],
    ['standing_spanish_fly', ['hit'], 'attacker'],
    ['top_rope_shooting_star_press', ['hit', 'miss', 'blocked'], 'attacker'],
  ] as const) {
    it(`keeps ${id} ${role} prone on the shipped outcomes at every size pairing`, () => {
      const loaded = readMove(JSON.parse(readFileSync(`moves/${id}.json`, 'utf8')));
      if (!loaded.ok) throw Error(loaded.problems.join('; '));
      for (const outcome of loaded.move.results.filter((r) => outcomes.some((id) => id === r.id))) {
        for (const a of [0.88, 1, 1.2])
          for (const d of [0.88, 1, 1.2]) {
            const native = filePlayback({ attacker: rig(a), defender: rig(d) }, loaded.move, outcome);
            native.draw(native.length);
            expect(native.lieFaces()[role], `${id} ${outcome.id} ${a}/${d}`).toBe('down');
          }
      }
    });
  }

  it('reads a size-specific replacement, including wrapped pitches and torso bends, without redrawing or mixing earlier samples', () => {
    const hit = structuredClone(resultOf(move, 'land')!);
    const end = hit.poses.at(-1)!;
    hit.attackerEnds = 'down';
    hit.defenderEnds = 'down';
    end.attacker.pitch = 270;
    end.attacker.roll = 0;
    end.attacker.chest = { bend: 0, side: 0, twist: 0 };
    end.defender.pitch = -281;
    end.defender.roll = 0;
    end.defender.chest = { bend: 0, side: 0, twist: 0 };
    const different = structuredClone(move);
    different.sizeOverrides = [
      {
        result: hit.id,
        pose: end.id,
        who: 'attacker',
        attackerSize: 'small',
        defenderSize: 'huge',
        man: { ...structuredClone(end.attacker), pitch: 450 },
      },
    ];
    const standard = filePlayback({ attacker: rig(), defender: rig() }, different, hit);
    standard.draw(standard.length);
    expect(standard.lieFaces()).toEqual({ attacker: 'up', defender: 'down' });
    const reversed = filePlayback({ attacker: rig(0.88), defender: rig(1.2) }, different, hit);
    reversed.draw(reversed.length);
    expect(reversed.lieFaces()).toEqual({ attacker: 'down', defender: 'down' });
    const first = reversed.draw(0);
    expect(reversed.lieFaces()).not.toEqual({ attacker: 'down', defender: 'down' });
    expect(reversed.draw(0)).toEqual(first);
    reversed.draw(reversed.length);
    expect(reversed.lieFaces()).toEqual({ attacker: 'down', defender: 'down' });
  });
});
