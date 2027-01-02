import { readFileSync } from 'node:fs';
import { BoxGeometry } from 'three';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { changedMoves } from '../tools/moves/changedMoves';
import { BLOCKING, REQUIRED, judge, requiredSupportFrames } from '../tools/moves/gateRules';
import {
  PENETRATION_PAIR_BUDGET,
  PENETRATION_TOLERANCE_M,
  boneRegion,
  measurePenetration,
  partRegions,
} from '../tools/moves/penetration';
import { defaults } from '../tools/moves/physicalCheck';
import type { SurfaceTriangle } from '../tools/moves/physicalCrossing';
import type { GeometrySample } from '../tools/moves/physicalRegions';
import { defaultOptions, preflightModel, preflightMove, type PreflightModel } from '../tools/moves/preflightCore';
import { readMove } from '../src/data/moveFile/check';
import type { Role } from '../src/data/moveFile/sample';
import type { Vec } from '../src/data/moveFile/vec';

// The collision gate (Josh, Jan 1 2027). Unit cases use two synthetic closed boxes with known overlap. The gate cases
// run on the real Kojiro and Tane models: the rejected Camel Clutch (#1055, the file at commit 5a76e147) must be
// blocked, and a clean control must pass, in both castings. Default runs measure the keyframes that carry each claim;
// PREFLIGHT_FULL=1 (pnpm preflight:full) runs every sampled time of every outcome, as the CLI gate does.
const FULL = process.env.PREFLIGHT_FULL === '1';
vi.setConfig({ testTimeout: FULL ? 900000 : 90000 });

/** A closed, outward-wound box as skinned triangles of one bone, so the region is known. */
function box(bone: string, at: [number, number, number], size = 0.2): GeometrySample {
  const g = new BoxGeometry(size, size, size).toNonIndexed();
  const p = g.getAttribute('position');
  const triangles: SurfaceTriangle[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((k): Vec => [p.getX(i + k) + at[0], p.getY(i + k) + at[1], p.getZ(i + k) + at[2]]) as [
      Vec,
      Vec,
      Vec,
    ];
    triangles.push({
      mesh: bone,
      vertices: v,
      meshOrdinal: 0,
      triangleOrdinal: i / 3,
      influences: [[{ bone, weight: 1 }], [{ bone, weight: 1 }], [{ bone, weight: 1 }]],
    });
  }
  return { points: [], skin: [], missingMeshes: 0, triangles };
}
const pair = (dx: number) => ({ attacker: box('Head', [0, 0, 0]), defender: box('pelvis', [dx, 0.04, 0.03]) });

describe('penetration by body region (synthetic boxes)', () => {
  test('bones and contact parts map to the same coarse regions', () => {
    expect(boneRegion('Head')).toBe('head');
    expect(boneRegion('pelvis')).toBe('hips');
    expect(boneRegion('hand_l')).toBe('left_hand');
    expect(boneRegion('middle_01_l')).toBe('left_hand');
    expect(boneRegion('calf_r')).toBe('right_shin');
    expect(boneRegion('mystery')).toBe('other');
    expect(partRegions('lower_back')).toEqual(['torso']);
    expect(partRegions('left_hand')).toEqual(['left_hand']);
    expect(partRegions('head')).toEqual(['head']);
  });

  test('boxes 0.2 m wide overlapping by 0.05 m report the region pair and the deepest vertex inside the other (0.03 m)', () => {
    const r = measurePenetration(pair(0.15), []);
    expect(r.status).toBe('measured');
    if (r.status !== 'measured') return;
    expect(r.regions).toHaveLength(1);
    const [x] = r.regions;
    expect([x.attacker, x.defender, x.declared]).toEqual(['head', 'hips', []]);
    expect(x.depth).toBeGreaterThan(0.025);
    expect(x.depth).toBeLessThan(0.035);
    expect(x.penetrating).toBeGreaterThan(0);
    expect(x.point).toHaveLength(3);
  });

  test('separate boxes and boxes that only touch read as no penetration', () => {
    for (const dx of [0.5, 0.2]) {
      const r = measurePenetration(pair(dx), []);
      expect(r.status).toBe('measured');
      if (r.status === 'measured')
        expect(Math.max(0, ...r.regions.map((x) => x.depth))).toBeLessThanOrEqual(PENETRATION_TOLERANCE_M);
    }
  });

  test('a declared contact is labelled apart from an unintended crossing, and is not an exemption', () => {
    const declared = [
      {
        id: 'chin',
        role: 'attacker' as Role,
        part: 'head' as const,
        otherRole: 'defender' as Role,
        otherPart: 'hips' as const,
      },
    ];
    const named = measurePenetration(pair(0.15), declared);
    const plain = measurePenetration(pair(0.15), []);
    if (named.status !== 'measured' || plain.status !== 'measured') throw Error('not measured');
    expect(named.regions[0].declared).toEqual(['chin']);
    expect(plain.regions[0].declared).toEqual([]);
    // Same depth either way: naming the contact changes the label and never the measurement.
    expect(named.regions[0].depth).toBeCloseTo(plain.regions[0].depth, 6);
    // A declared contact the other way round does not match this region pair.
    const other = measurePenetration(pair(0.15), [{ ...declared[0], part: 'left_hand' as const }]);
    if (other.status === 'measured') expect(other.regions[0].declared).toEqual([]);
  });

  test('missing geometry and an exhausted budget are unknown, never a pass', () => {
    const gap = { ...pair(0.15).attacker, missingMeshes: 1 };
    expect(measurePenetration({ attacker: gap, defender: pair(0.15).defender }, [])).toMatchObject({
      status: 'unknown',
    });
    expect(measurePenetration(pair(0.15), [], PENETRATION_TOLERANCE_M, 3)).toMatchObject({ status: 'unknown' });
    expect(PENETRATION_PAIR_BUDGET).toBeGreaterThan(25000);
  });
});

describe('gate rules and selection', () => {
  test('blocking and required sets are explicit; nothing existing is loosened', () => {
    expect(BLOCKING).toEqual(expect.arrayContaining(['penetration', 'floor', 'support', 'contact', 'reach']));
    expect(BLOCKING).not.toContain('guard');
    expect(BLOCKING).not.toContain('hinge');
    expect(REQUIRED).toEqual(expect.arrayContaining(['penetration', 'floor']));
    expect(PENETRATION_TOLERANCE_M).toBeGreaterThan(0);
    expect(defaults.contactTolerance).toBe(0.07);
    expect(defaults.floorTolerance).toBe(0.03);
    expect(defaults.endingTolerance).toBe(0.12);
    expect(defaults.overlapTolerance).toBe(0.04);
  });

  test('only new, changed or renamed move files are gated, never the rest of moves/', () => {
    const calls: string[][] = [];
    const git = (...args: string[]) => {
      calls.push(args);
      if (args[0] === 'merge-base') return ['abc123'];
      if (args[0] === 'diff') return ['moves/b.json', 'moves/a.json', 'docs/x.md', 'moves/sub/c.json'];
      return ['moves/a.json', 'moves/new.json'];
    };
    expect(changedMoves('origin/main', git)).toEqual(['moves/a.json', 'moves/b.json', 'moves/new.json']);
    expect(calls[1]).toContain('--diff-filter=AMR');
    expect(calls[1]).toContain('abc123');
    expect(() => changedMoves('origin/main', () => [])).toThrow(/merge base/);
  });

  test('support is required evidence only at a held pose or a resting endpoint', () => {
    const base = { poses: [{ id: 'a' }, { id: 'b' }, { id: 'z' }] } as never;
    expect([
      ...requiredSupportFrames({
        ...(base as object),
        heldPose: 'b',
        attackerEnds: 'standing',
        defenderEnds: 'standing',
      } as never),
    ]).toEqual(['b']);
    expect([
      ...requiredSupportFrames({
        ...(base as object),
        heldPose: null,
        attackerEnds: 'standing',
        defenderEnds: 'down',
      } as never),
    ]).toEqual(['z']);
    expect(
      requiredSupportFrames({
        ...(base as object),
        heldPose: null,
        attackerEnds: 'standing',
        defenderEnds: 'standing',
      } as never).size
    ).toBe(0);
  });
});

const CAMEL = 'tests/fixtures/preflight/camel_clutch.json';
const CONTROL = 'tests/fixtures/preflight/preflight_control_resting.json';
let models: Record<string, PreflightModel>;
beforeAll(async () => {
  models = { kojiro: await preflightModel('kojiro-sakamoto'), tane: await preflightModel('tane-whakatau') };
}, 240000);
type Json = any;
const castings = [
  ['kojiro', 'tane'],
  ['tane', 'kojiro'],
] as const;
/** The gate on one file in one casting. `key` narrows to one keyframe unless the full run is on. */
function gate(file: string, [a, d]: readonly [string, string], key?: string, mutate: (m: Json) => void = () => {}) {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  mutate(json);
  const o = defaultOptions();
  o.physical.hz = FULL ? 15 : 2;
  if (key && !FULL) o.physical.key = key;
  const report = preflightMove({ json, file, sha256: 'test' }, { attacker: models[a], defender: models[d] }, o);
  const read = readMove(json);
  return { report, verdict: judge(report, read.ok ? read.move : undefined) };
}

describe('the rejected Camel Clutch (#1055) is blocked; a clean control passes', () => {
  for (const c of castings)
    test(`Camel Clutch as ${c[0]} on ${c[1]}: blocked at the held pose with frame, actor, region and depth`, () => {
      const { verdict } = gate(CAMEL, c, 'hold');
      expect(verdict.status).toBe('block');
      const pen = verdict.blockers.filter((b) => b.check === 'penetration' && b.kind === 'failure');
      expect(pen.length).toBeGreaterThan(0);
      for (const b of pen) {
        expect(['hit', 'miss', 'blocked']).toContain(b.outcome);
        if (!FULL) expect(b.outcome).toBe('hit');
        expect(b.actor).toBe('attacker');
        expect(b.part).toMatch(/^attacker\.\w+ × defender\.\w+$/);
        expect(b.frame).toBeTruthy();
        expect(b.seconds).toBeGreaterThanOrEqual(0);
        expect(b.measured!).toBeGreaterThan(b.limit!);
        expect(b.limit).toBe(PENETRATION_TOLERANCE_M);
      }
      // The grip the owner rejected: the named chin contacts themselves penetrate, and are reported as declared contact.
      const declared = pen.filter((b) => /Declared contact (chin_left|chin_right|seat)/.test(b.reason));
      expect(declared.length).toBeGreaterThan(0);
      // Intentional contact and unintended crossing are reported apart.
      expect(pen.some((b) => b.reason.startsWith('Unintended mesh intersection'))).toBe(true);
      expect(Math.max(...pen.map((b) => b.measured!))).toBeGreaterThan(0.015);
    });

  for (const c of castings)
    test(`clean control as ${c[0]} on ${c[1]}: passes, with penetration, floor and resting support measured`, () => {
      const { report, verdict } = gate(CONTROL, c);
      expect(verdict.blockers).toEqual([]);
      expect(verdict.status).toBe('pass');
      expect(report.coverage.penetration.pass).toBeGreaterThan(0);
      expect(report.coverage.floor.pass).toBeGreaterThan(0);
      expect(report.coverage.support.pass).toBeGreaterThan(0);
      expect(report.coverage.penetration.fail + report.coverage.penetration.unknown).toBe(0);
    });

  test('the same control with the attacker pushed into the downed man is blocked, with region and depth', () => {
    const { verdict } = gate(CONTROL, castings[0], 'rest', (m) => {
      m.results[0].poses.find((p: Json) => p.id === 'rest').attacker.hips.forward = -0.6;
      m.sizeOverrides = [];
    });
    expect(verdict.status).toBe('block');
    const pen = verdict.blockers.filter((b) => b.check === 'penetration');
    expect(pen.length).toBeGreaterThan(0);
    expect(pen[0]).toMatchObject({ kind: 'failure', outcome: 'hit' });
    if (!FULL) expect(pen[0].frame).toBe('rest');
  });

  test('the control with its downed man floating fails the resting endpoint', () => {
    const { verdict } = gate(CONTROL, castings[0], 'rest', (m) => {
      const p = m.results[0].poses.find((q: Json) => q.id === 'rest');
      p.defender.hips.up += 0.35;
      m.sizeOverrides = [];
    });
    expect(verdict.status).toBe('block');
    expect(
      verdict.blockers.some((b) => b.check === 'support' && b.actor === 'defender' && /floats/.test(b.reason))
    ).toBe(true);
  });

  test('unknown required evidence blocks: a penetration reading that cannot be made is not a pass', () => {
    const { report } = gate(CONTROL, castings[0]);
    const unknown = {
      ...report,
      findings: [
        ...report.findings,
        {
          check: 'penetration',
          verdict: 'unknown',
          severity: 'warning',
          move: report.move,
          outcome: 'hit',
          actor: 'attacker',
          frame: 'rest',
          seconds: 0.6,
          samples: 1,
          reason: 'Triangle-pair budget exhausted; the intersections found are a lower bound',
        },
      ],
    } as typeof report;
    const read = readMove(JSON.parse(readFileSync(CONTROL, 'utf8')));
    const v = judge(unknown, read.ok ? read.move : undefined);
    expect(v.status).toBe('block');
    expect(v.blockers.find((b) => b.check === 'penetration')).toMatchObject({ kind: 'unknown-required-evidence' });
    // Unknown guard or hinge coverage stays advisory.
    const advisory = { ...unknown, findings: [{ ...unknown.findings.at(-1)!, check: 'guard' }] } as typeof report;
    expect(judge(advisory, read.ok ? read.move : undefined).status).toBe('pass');
  });

  test.skipIf(!FULL)('whole results, every outcome and both castings: Camel blocked, control passes', () => {
    for (const c of castings) {
      expect(gate(CAMEL, c).verdict.status).toBe('block');
      const control = gate(CONTROL, c);
      expect(control.verdict.blockers).toEqual([]);
    }
  });
});
