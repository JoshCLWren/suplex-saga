import { readFileSync } from 'node:fs';
import { beforeAll, expect, test, vi } from 'vitest';
import { defaultOptions, preflightModel, preflightMove, type PreflightModel } from '../tools/moves/preflightCore';
import { summary } from '../tools/moves/preflightSummary';
import type { Finding, MoveReport, PreflightReport } from '../tools/moves/preflightTypes';
import { APIS, CHECKS } from '../tools/moves/preflightTypes';
import { FLOAT_TOLERANCE_M, PLANT_DRIFT_M, SINK_TOLERANCE_M, type Airborne } from '../tools/moves/preflightSupport';
import { defaults } from '../tools/moves/physicalCheck';

// Real moves on the real Kojiro and Tane models. Every bad case is a copy of a shipped move with one authored
// change, judged against the unchanged copy, so an edit to the move file cannot turn these into false alarms.
//
// Default (pnpm test, pnpm check): each case measures the one keyframe that shows the defect, a few seconds in all.
// Slow diagnostic (pnpm preflight:full, PREFLIGHT_FULL=1): the same cases over every sampled time of the whole
// result, plus the checks that need two or more samples (drift and step continuity). Nothing is dropped, only
// deferred: run it before trusting a change to the preflight itself.
const FULL = process.env.PREFLIGHT_FULL === '1';
vi.setConfig({ testTimeout: FULL ? 600000 : 60000 });
const FILE = 'moves/iron_forearm.json';
const SPINE = 'moves/iron_spinebuster.json';
const CONTROL = 'tests/fixtures/preflight/preflight_control_spinebuster.json';
type Json = any;
let models: Record<'attacker' | 'defender', PreflightModel>;
const pose = (m: Json, id: string) => m.results[0].poses.find((p: Json) => p.id === id);
/** `key` limits the run to one keyframe unless the slow diagnostic is on. */
const run = (mutate: (m: Json) => void = () => {}, file = FILE, key?: string, airborne?: Airborne[]): MoveReport => {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  mutate(json);
  const o = defaultOptions();
  o.physical.hz = 2;
  o.physical.outcome = 'hit';
  if (key && !FULL) o.physical.key = key;
  if (airborne) o.airborne = airborne;
  return preflightMove({ json, file, sha256: 'test' }, models, o);
};
const fails = (r: MoveReport, check: string, actor?: string, part?: string) =>
  r.findings.filter(
    (f) =>
      f.verdict === 'fail' && f.check === check && (!actor || f.actor === actor) && (!part || f.part?.includes(part))
  );
const worst = (fs: Finding[]) => Math.max(0, ...fs.map((f) => (f.measured ?? 0) - (f.limit ?? 0)));
const wing = { forward: 0, up: 0.2, right: 1 };

let finish: MoveReport, impact: MoveReport;
beforeAll(async () => {
  models = { attacker: await preflightModel('kojiro-sakamoto'), defender: await preflightModel('tane-whakatau') };
  finish = run(() => {}, FILE, 'finish');
  impact = run(() => {}, FILE, 'impact');
}, 240000);

test('the report tells failures, exemptions and unknown coverage apart, with who, when and why', () => {
  const all = [...finish.findings, ...impact.findings];
  expect(new Set(all.map((f) => f.verdict))).toEqual(new Set(['fail', 'exempt', 'unknown']));
  for (const f of all) {
    expect(f.severity).toBe({ fail: 'error', exempt: 'info', unknown: 'warning' }[f.verdict as 'fail']);
    expect(f.move).toBe('iron_forearm');
    expect(f.outcome).toBe('hit');
    expect(f.reason.length).toBeGreaterThan(5);
    if (f.check !== 'schema') expect(f.actor && f.model && f.seconds !== undefined && f.frame).toBeTruthy();
  }
  // Only the standing endpoint is judged against the neutral guard; the mid-move frame is exempt on purpose.
  expect(impact.findings.some((f) => f.check === 'guard' && f.verdict === 'exempt')).toBe(true);
  expect(fails(impact, 'guard').filter((f) => f.frame !== 'finish')).toEqual([]);
  expect(fails(finish, 'guard').every((f) => f.frame === 'finish' && f.seconds === 1.6)).toBe(true);
  expect(fails(finish, 'guard').length).toBeGreaterThan(0);
  // Unknown coverage is its own verdict, never a pass: same-body overlap is not mesh proof.
  expect(impact.findings.some((f) => f.check === 'collision' && f.verdict === 'unknown')).toBe(true);
  expect(finish.status).toBe('fail');
  for (const check of CHECKS) expect(APIS[check].length).toBeGreaterThan(0);
});

test('known good readings on the actual models pass, and stay absent from the findings', () => {
  expect(impact.coverage.schema.pass).toBe(1);
  for (const check of ['contact', 'reach', 'hinge'] as const)
    expect(impact.coverage[check].pass, check).toBeGreaterThan(0);
  for (const check of ['schema', 'reach', 'contact', 'hinge'] as const) expect(fails(impact, check), check).toEqual([]);
  // The attacker's right arm meets the approved guard at the endpoint while the left arm does not: judged per arm.
  expect(fails(finish, 'guard', 'attacker', 'right_elbow')).toEqual([]);
  expect(fails(finish, 'guard', 'attacker', 'left_elbow').length).toBeGreaterThan(0);
  expect(finish.coverage.guard.pass).toBeGreaterThan(0);
});

test('a broken file is a schema failure and every other check is unknown, not passed', () => {
  const r = run((m) => (pose(m, 'frame_39').attacker.leftFoot.target.forward += 0.25));
  expect(r.status).toBe('fail');
  expect(fails(r, 'schema')[0].reason).toMatch(/leftFoot slides 25 cm/);
  expect(r.counts.fail).toBeGreaterThan(0);
  expect(r.counts.pass).toBe(0);
  expect(
    r.findings
      .filter((f) => f.verdict === 'unknown')
      .map((f) => f.check)
      .sort()
  ).toEqual(CHECKS.filter((c) => c !== 'schema').sort());
});

test('a move with nothing to measure is unknown coverage, never a silent pass', () => {
  const r = run(() => {}, 'moves/apex_cutter.json'); // this move has no results at all
  expect(r.counts).toMatchObject({ fail: 0, pass: 1 });
  expect(
    r.findings
      .filter((f) => f.verdict === 'unknown')
      .map((f) => f.check)
      .sort()
  ).toEqual(CHECKS.filter((c) => c !== 'schema').sort());
  expect(r.findings[0].reason).toMatch(/No result with poses/);
});

test('a body driven through the mat and folded backward is caught at that frame', () => {
  const mutate = (m: Json) => {
    const a = pose(m, 'frame_9').attacker;
    a.hips.up = 0.35;
    a.pitch = 90;
  };
  const r = run(mutate, FILE, 'frame_9');
  const base = run(() => {}, FILE, 'frame_9');
  const hinge = fails(r, 'hinge', 'attacker').filter((f) => f.frame === 'frame_9');
  expect(hinge.map((f) => f.part)).toContain('left_knee');
  expect(fails(base, 'hinge')).toEqual([]);
  expect(worst(fails(r, 'floor', 'attacker'))).toBeGreaterThan(worst(fails(base, 'floor', 'attacker')));
});

test('a strike that cannot reach its target fails contact and reach at the impact frame', () => {
  const r = run((m) => (pose(m, 'impact').defender.hips.forward += 1), FILE, 'impact');
  const contact = fails(r, 'contact', 'attacker');
  expect(contact[0]).toMatchObject({ frame: 'impact', outcome: 'hit', severity: 'error', model: 'kojiro-sakamoto' });
  expect(contact[0].measured).toBeGreaterThan(contact[0].limit!);
  expect(fails(r, 'reach', 'defender').some((f) => f.frame === 'impact')).toBe(true);
  expect(fails(impact, 'contact').length + fails(impact, 'reach').length).toBe(0);
});

test('a chicken-wing elbow at the standing endpoint fails the guard; the same arms mid-move are an exemption', () => {
  const r = run((m) => (pose(m, 'finish').attacker.rightHand.elbow = wing), FILE, 'finish');
  const bad = fails(r, 'guard', 'attacker', 'right_elbow');
  expect(bad[0]).toMatchObject({ frame: 'finish', seconds: 1.6, model: 'kojiro-sakamoto' });
  expect(fails(finish, 'guard', 'attacker', 'right_elbow')).toEqual([]);
  const mid = run((m) => (pose(m, 'frame_9').attacker.rightHand.elbow = wing), FILE, 'frame_9');
  expect(fails(mid, 'guard', 'attacker', 'right_elbow')).toEqual([]);
  expect(mid.findings.some((f) => f.check === 'guard' && f.verdict === 'exempt' && f.actor === 'attacker')).toBe(true);
});

test('a downed wrestler floating above the mat fails resting support; sinking fails too; lying on it passes', () => {
  const lift = (up: number) => (m: Json) => (pose(m, 'finish').defender.hips.up += up);
  const base = run(() => {}, SPINE, 'finish');
  expect(base.coverage.support.pass).toBeGreaterThan(0);
  expect(fails(base, 'support')).toEqual([]);
  const floating = fails(run(lift(0.35), SPINE, 'finish'), 'support', 'defender');
  expect(floating).toHaveLength(1);
  expect(floating[0]).toMatchObject({ frame: 'finish', model: 'tane-whakatau', severity: 'error' });
  expect(floating[0].reason).toMatch(/floats/);
  expect(floating[0].measured).toBeGreaterThan(floating[0].limit! * 3);
  // Heels stay on the mat in that pose, so the torso, not the feet, decides.
  const sunk = fails(run(lift(-0.15), SPINE, 'finish'), 'support', 'defender');
  expect(sunk.map((f) => f.part).sort()).toEqual(['back', 'hip']);
  expect(sunk.every((f) => /sinks/.test(f.reason))).toBe(true);
  // An authored standing ending is not judged as resting.
  expect(base.findings.some((f) => f.actor === 'attacker' && /floats|sinks/.test(f.reason))).toBe(false);
});

test('declared support, intentional airborne motion and unknown coverage are three different verdicts', () => {
  const plain = run(() => {}, SPINE, 'finish');
  const jump = run(() => {}, SPINE, 'finish', [{ role: 'attacker', from: 1.7, to: 1.9, reason: 'test leap' }]);
  // Without a declaration the attacker's support at that time is unknown, and nothing is exempt.
  expect(plain.coverage.support.unknown).toBeGreaterThan(0);
  expect(plain.coverage.support.exempt).toBe(0);
  // Declared airborne on purpose: exempt (info), with the author's reason, in place of that unknown or pass.
  const exempt = jump.findings.filter((f) => f.check === 'support' && f.verdict === 'exempt');
  expect(exempt.length).toBeGreaterThan(0);
  expect(exempt.every((f) => f.actor === 'attacker' && f.severity === 'info')).toBe(true);
  expect(exempt[0].reason).toBe('Intentional airborne motion: test leap');
  // Declared resting: the downed defender at the finish passes in both runs.
  for (const r of [plain, jump]) expect(r.coverage.support.pass).toBeGreaterThan(0);
  expect(fails(jump, 'support')).toEqual([]);
});

test('the report is deterministic, machine readable and summarised in a few lines', () => {
  expect(JSON.stringify(run(() => {}, FILE, 'finish'))).toBe(JSON.stringify(finish));
  expect(JSON.stringify(finish)).not.toMatch(/elapsed|timestamp|Date/);
  const report: PreflightReport = {
    format: 1,
    tool: 'pnpm move:preflight',
    advisory: true,
    options: {},
    apis: APIS,
    status: finish.status,
    counts: finish.counts,
    reports: [finish],
  };
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  const text = summary(report);
  expect(text.split('\n').length).toBeLessThan(60);
  expect(text).toMatch(/^FAIL iron_forearm: /);
  expect(text).toMatch(/guard\s+hit\/attacker\(kojiro-sakamoto\) @finish 1\.6s left_elbow/);
  expect(text).toMatch(/unknown coverage is not a pass|FAILURES FOUND/);
});

test('end-to-end control: a corrected copy of a shipped move has no failures, and the shipped original does', () => {
  // Keyframes that carry each check: the finish (guard, resting support, floor, hinge) and the impact (contact, reach).
  const clean = [run(() => {}, CONTROL, 'finish'), run(() => {}, CONTROL, 'impact')];
  const original = run(() => {}, SPINE, 'finish');
  // Mesh penetration (the collision gate, tests/collisionGate.test.ts) is judged there: this grapple control is
  // clean for every older check, and at the scoop impact its hands and legs do cross the downed man's mesh.
  const other = (r: MoveReport) => r.findings.filter((f) => f.verdict === 'fail' && f.check !== 'penetration');
  for (const r of clean) expect(other(r), JSON.stringify(other(r))).toEqual([]);
  expect(fails(clean[0], 'penetration')).toEqual([]);
  expect(fails(clean[1], 'penetration').length).toBeGreaterThan(0);
  for (const check of ['schema', 'floor', 'hinge', 'guard', 'support'] as const)
    expect(clean[0].coverage[check].pass, check).toBeGreaterThan(0);
  expect(clean[1].coverage.contact.pass + clean[1].coverage.reach.pass).toBeGreaterThan(0);
  // Anything unmeasurable stays listed as unknown, not hidden.
  expect(clean[0].counts.unknown).toBeGreaterThan(0);
  // The only authored difference is the finish elbows; the shipped original fails the guard there and nowhere else.
  expect(original.status).toBe('fail');
  expect(
    original.findings.filter((f) => f.verdict === 'fail').every((f) => f.check === 'guard' && f.frame === 'finish')
  ).toBe(true);
  // Same control, chicken wing put back: fails again.
  const bad = run((m) => (pose(m, 'finish').attacker.leftHand.elbow = { ...wing, right: -1 }), CONTROL, 'finish');
  expect(fails(bad, 'guard', 'attacker', 'left_elbow').length).toBeGreaterThan(0);
});

test.skipIf(!FULL)('slow diagnostic: the whole control result has no failures at every sampled time', () => {
  const whole = run(() => {}, CONTROL);
  expect(whole.findings.filter((f) => f.verdict === 'fail' && f.check !== 'penetration')).toEqual([]);
  expect(whole.counts.pass).toBeGreaterThan(100);
  expect(run(() => {}, SPINE).status).toBe('fail');
});

test.skipIf(!FULL)('slow diagnostic: whole-result runs add continuity checks the keyframe runs cannot make', () => {
  const full = run(() => {}, FILE);
  expect(full.coverage.support.pass + full.coverage.support.fail).toBeGreaterThan(1);
  const bad = run((m) => (pose(m, 'impact').defender.hips.forward += 1));
  expect(fails(bad, 'support', 'defender').some((f) => f.frame === 'impact')).toBe(true);
  expect(fails(bad, 'contact', 'attacker').length).toBeGreaterThan(0);
  expect(full.findings.some((f) => f.check === 'guard' && f.verdict === 'exempt' && f.seconds === 0)).toBe(true);
});

test('the resting limits are named constants that stay equal to the existing physical tolerances', () => {
  expect(FLOAT_TOLERANCE_M).toBe(defaults.contactTolerance);
  expect(SINK_TOLERANCE_M).toBe(defaults.floorTolerance);
  expect(PLANT_DRIFT_M).toBe(defaultOptions().ground.drift);
  expect(defaultOptions().ground.gap).toBe(FLOAT_TOLERANCE_M);
});
