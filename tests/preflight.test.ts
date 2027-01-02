import { readFileSync } from 'node:fs';
import { beforeAll, expect, test, vi } from 'vitest';
import { defaultOptions, preflightModel, preflightMove, type PreflightModel } from '../tools/moves/preflightCore';
import { summary } from '../tools/moves/preflightSummary';
import type { Finding, MoveReport, PreflightReport } from '../tools/moves/preflightTypes';
import { APIS, CHECKS } from '../tools/moves/preflightTypes';

// Real moves on the real Kojiro and Tane models. Every bad case is a copy of a shipped move with one authored
// change, judged against the unchanged copy, so an edit to the move file cannot turn these into false alarms.
const FILE = 'moves/iron_forearm.json';
vi.setConfig({ testTimeout: 240000 });
type Json = any;
let models: Record<'attacker' | 'defender', PreflightModel>;
const options = () => {
  const o = defaultOptions();
  o.physical.hz = 2;
  o.physical.outcome = 'hit';
  return o;
};
const pose = (m: Json, id: string) => m.results[0].poses.find((p: Json) => p.id === id);
const run = (mutate: (m: Json) => void = () => {}, file = FILE): MoveReport => {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  mutate(json);
  return preflightMove({ json, file, sha256: 'test' }, models, options());
};
const fails = (r: MoveReport, check: string, actor?: string, part?: string) =>
  r.findings.filter(
    (f) =>
      f.verdict === 'fail' && f.check === check && (!actor || f.actor === actor) && (!part || f.part?.includes(part))
  );
const worst = (fs: Finding[]) => Math.max(0, ...fs.map((f) => (f.measured ?? 0) - (f.limit ?? 0)));

let base: MoveReport;
beforeAll(async () => {
  models = { attacker: await preflightModel('kojiro-sakamoto'), defender: await preflightModel('tane-whakatau') };
  base = run();
}, 240000);

test('the report tells failures, exemptions and unknown coverage apart, with who, when and why', () => {
  const verdicts = new Set(base.findings.map((f) => f.verdict));
  expect(verdicts).toEqual(new Set(['fail', 'exempt', 'unknown']));
  for (const f of base.findings) {
    expect(f.severity).toBe({ fail: 'error', exempt: 'info', unknown: 'warning' }[f.verdict as 'fail']);
    expect(f.move).toBe('iron_forearm');
    expect(f.outcome).toBe('hit');
    expect(f.reason.length).toBeGreaterThan(5);
    if (f.check !== 'schema') expect(f.actor && f.model && f.seconds !== undefined && f.frame).toBeTruthy();
  }
  // Frames before the recovery endpoint are exempt from the neutral guard on purpose; the endpoint is judged.
  expect(base.findings.some((f) => f.check === 'guard' && f.verdict === 'exempt' && f.seconds === 0)).toBe(true);
  expect(base.findings.some((f) => f.check === 'guard' && f.verdict === 'fail' && f.frame === 'finish')).toBe(true);
  // Unknown coverage is its own verdict, never a pass: same-body overlap is not mesh proof.
  expect(base.findings.some((f) => f.check === 'collision' && f.verdict === 'unknown')).toBe(true);
  expect(base.counts.pass).toBeGreaterThan(0);
  expect(base.status).toBe('fail');
  for (const check of CHECKS) expect(APIS[check].length).toBeGreaterThan(0);
});

test('known good readings on the actual models pass, and stay absent from the findings', () => {
  // The untouched move: schema, reach, contact and both hinges are clean; the attacker's right arm meets the approved guard.
  expect(base.coverage.schema.pass).toBe(1);
  for (const check of ['contact', 'reach', 'hinge', 'support'] as const)
    expect(base.coverage[check].pass, check).toBeGreaterThan(0);
  expect(fails(base, 'schema')).toEqual([]);
  expect(fails(base, 'reach')).toEqual([]);
  expect(fails(base, 'contact')).toEqual([]);
  expect(fails(base, 'hinge')).toEqual([]);
  expect(fails(base, 'guard', 'attacker', 'right_elbow')).toEqual([]);
  expect(base.coverage.guard.pass).toBeGreaterThan(0);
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
  const r = run((m) => {
    const a = pose(m, 'frame_9').attacker;
    a.hips.up = 0.35;
    a.pitch = 90;
  });
  const hinge = fails(r, 'hinge', 'attacker').filter((f) => f.frame === 'frame_9');
  expect(hinge.length).toBeGreaterThan(0);
  expect(hinge.map((f) => f.part)).toContain('left_knee');
  expect(fails(base, 'hinge')).toEqual([]);
  expect(worst(fails(r, 'floor', 'attacker'))).toBeGreaterThan(worst(fails(base, 'floor', 'attacker')));
});

test('a strike that cannot reach its target fails contact, reach and support at the impact frame', () => {
  const r = run((m) => (pose(m, 'impact').defender.hips.forward += 1));
  const contact = fails(r, 'contact', 'attacker');
  expect(contact.length).toBeGreaterThan(0);
  expect(contact[0]).toMatchObject({ frame: 'impact', outcome: 'hit', severity: 'error', model: 'kojiro-sakamoto' });
  expect(contact[0].measured).toBeGreaterThan(contact[0].limit!);
  expect(fails(r, 'reach', 'defender').some((f) => f.frame === 'impact')).toBe(true);
  expect(fails(r, 'support', 'defender').some((f) => f.frame === 'impact')).toBe(true);
  expect(fails(base, 'contact').length + fails(base, 'reach').length).toBe(0);
});

test('a chicken-wing elbow at the standing endpoint fails the guard; the untouched arm passes', () => {
  const r = run((m) => (pose(m, 'finish').attacker.rightHand.elbow = { forward: 0, up: 0.2, right: 1 }));
  const wing = fails(r, 'guard', 'attacker', 'right_elbow');
  expect(wing.length).toBeGreaterThan(0);
  expect(wing[0]).toMatchObject({ frame: 'finish', seconds: 1.6, model: 'kojiro-sakamoto' });
  expect(fails(base, 'guard', 'attacker', 'right_elbow')).toEqual([]);
});

test('the same raised arms before the endpoint are an exemption, not a failure', () => {
  const r = run((m) => (pose(m, 'frame_9').attacker.rightHand.elbow = { forward: 0, up: 0.2, right: 1 }));
  expect(fails(r, 'guard', 'attacker', 'right_elbow')).toEqual([]);
  expect(r.findings.some((f) => f.check === 'guard' && f.verdict === 'exempt' && f.actor === 'attacker')).toBe(true);
});

test('the report is deterministic, machine readable and summarised in a few lines', () => {
  const again = run();
  expect(JSON.stringify(again)).toBe(JSON.stringify(base));
  expect(JSON.stringify(base)).not.toMatch(/elapsed|timestamp|Date/);
  const report: PreflightReport = {
    format: 1,
    tool: 'pnpm move:preflight',
    advisory: true,
    options: {},
    apis: APIS,
    status: base.status,
    counts: base.counts,
    reports: [base],
  };
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  const text = summary(report);
  expect(text.split('\n').length).toBeLessThan(60);
  expect(text).toMatch(/^FAIL iron_forearm: /);
  expect(text).toMatch(/guard\s+hit\/attacker\(kojiro-sakamoto\) @finish 1\.6s left_elbow/);
  expect(text).toMatch(/unknown coverage is not a pass|FAILURES FOUND/);
});

test('end-to-end control: a corrected copy of a shipped move has no failures, and the shipped original does', () => {
  const control = 'tests/fixtures/preflight/preflight_control_spinebuster.json';
  const clean = run(() => {}, control);
  const original = run(() => {}, 'moves/iron_spinebuster.json');
  expect(clean.status).toBe('no-failures');
  expect(clean.counts.fail).toBe(0);
  expect(clean.counts.pass).toBeGreaterThan(100);
  // Every other check is still judged (pass counts) and anything unmeasurable stays listed as unknown, not hidden.
  for (const check of ['schema', 'floor', 'contact', 'hinge', 'guard'] as const)
    expect(clean.coverage[check].pass, check).toBeGreaterThan(0);
  expect(clean.counts.unknown).toBeGreaterThan(0);
  // The only authored difference is the finish elbows; the shipped original fails the guard there and nowhere else.
  expect(original.status).toBe('fail');
  expect(
    original.findings.filter((f) => f.verdict === 'fail').every((f) => f.check === 'guard' && f.frame === 'finish')
  ).toBe(true);
  // Same control, chicken wing put back: fails again.
  const wing = run((m) => (pose(m, 'finish').attacker.leftHand.elbow = { forward: 0, up: 0.2, right: -1 }), control);
  expect(fails(wing, 'guard', 'attacker', 'left_elbow').length).toBeGreaterThan(0);
});
