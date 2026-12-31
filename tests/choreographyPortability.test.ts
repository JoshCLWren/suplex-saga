import { describe, expect, it } from 'vitest';
import { compilePivot, DANCER, RIBBON } from '../tools/choreography/examples/pivotSource';
import { runStudioProof } from '../tools/choreography/examples/pivotProof';
import { requireAlignment } from '../tools/choreography/tracks';

describe('non-wrestling choreography on the actual Three.js scene graph', () => {
  it('uses named graph, reusable sections, arbitrary roles, provenance and an explicit intermediary', () => {
    const c = compilePivot();
    expect(c.direct.status).toBe('blocked');
    expect(c.choices).toMatchObject([
      { id: 'forward_quarter', status: 'unchecked-candidate' },
      { id: 'reverse_quarter', status: 'blocked' },
    ]);
    expect(c.chosen).toBe('forward_quarter');
    expect(new Set(c.tracks.map((t) => t.actor))).toEqual(new Set([DANCER, RIBBON]));
    const a = c.resolved.find((k) => k.id === 'finish_a_begin'),
      b = c.resolved.find((k) => k.id === 'finish_b_begin');
    if (!a || !b) throw Error('Shared section occurrences absent');
    expect(a.payload).toEqual(b.payload);
    expect(a.origin.pose).toBe(b.origin.pose);
    expect(a.origin.key).toBe(b.origin.key);
    expect(a.origin.path).not.toEqual(b.origin.path);
    expect(a.seconds).toBeCloseTo(0.96);
    expect(b.seconds).toBeCloseTo(1.26);
    // The generic registry preserves independent timings, not falsely synchronized wrestling pair keys.
    expect(() => requireAlignment(c.tracks)).toThrow(/misaligned|unaligned/);
    expect(c.budget.definitions).toBeGreaterThan(0);
  });
  it('solves an actual planted mesh point without scale or arbitrary prop movement and checks every independent key plus the sample grid', () => {
    const r = runStudioProof('good');
    expect(r.coverage).toMatchObject({
      samples: 59,
      sourceKeyTimes: 20,
      gridHz: 30,
      passed: 59,
      failed: 0,
      unknown: 0,
      deterministic: true,
    });
    expect(r.metrics.plantInitialMax).toBeGreaterThan(0.25);
    expect(r.metrics.plantFinalMax).not.toBeNull();
    expect(r.metrics.plantFinalMax).toBeLessThanOrEqual(0.002);
    expect(r.metrics.gripFinalMax).toBeLessThanOrEqual(0.002);
    expect(r.metrics.floorMin).toBeGreaterThanOrEqual(-0.000001);
    expect(r.metrics.swingMin).toBeGreaterThan(0.11);
    expect(r.metrics.distinctRibbonTipPoints).toBeGreaterThan(30);
    for (const track of r.source.tracks)
      for (const time of track.keyTimes) expect(r.samples.some((s) => s.seconds === time)).toBe(true);
    for (const s of r.samples) {
      expect(s.solve.evaluations).toBeLessThanOrEqual(150);
      expect(Math.abs(s.mesh.root[0])).toBeLessThanOrEqual(s.rootBound);
      expect(Math.abs(s.mesh.root[2])).toBeLessThanOrEqual(s.rootBound);
      expect(s.mesh.root[1]).toBe(1);
    }
    expect(r.samples[0].mesh.heading).toBeCloseTo(0);
    expect(r.samples.at(-1)?.mesh.heading).toBeCloseTo(Math.PI / 2);
  });
  it('shorter permitted root adjustment produces honest contact failures, not hidden scaling', () => {
    const r = runStudioProof('short-reach');
    expect(r.coverage.failed).toBeGreaterThan(0);
    expect(r.metrics.plantFinalMax).toBeGreaterThan(0.2);
    expect(r.samples.some((s) => s.solve.residuals.some((v) => v.id === 'planted-sole' && v.status === 'unmet'))).toBe(
      true
    );
    expect(r.samples.every((s) => Math.abs(s.mesh.root[0]) <= 0.025 && Math.abs(s.mesh.root[2]) <= 0.025)).toBe(true);
  });
  it('catches a grip slip between all the primary heading keys through independent track samples', () => {
    const r = runStudioProof('slipping-grip');
    expect(r.coverage.failed).toBeGreaterThan(0);
    expect(r.metrics.gripFinalMax).toBeCloseTo(0.09, 5);
    const primary = r.source.tracks.find((t) => t.id === 'heading');
    if (!primary) throw Error('Missing source');
    expect(primary.keyTimes.includes(0.73)).toBe(false);
    expect(primary.keyTimes.every((t) => r.samples.find((s) => s.seconds === t)?.status === 'pass')).toBe(true);
    const slip = r.samples.find((s) => s.seconds === 0.73);
    expect(slip).toMatchObject({ status: 'fail', solve: { status: 'unmet' } });
    expect(slip?.solve.residuals.find((v) => v.id === 'ribbon-handle')?.status).toBe('unmet');
  });
  it('keeps absent physical observations unknown, with null rather than fake zero distance', () => {
    const r = runStudioProof('missing-anchor');
    expect(r.coverage.unknown).toBe(r.coverage.samples);
    expect(r.coverage.passed).toBe(0);
    expect(r.metrics.plantInitialMax).toBeNull();
    expect(r.metrics.plantFinalMax).toBeNull();
    expect(r.samples.every((s) => s.solve.stop === 'missing-anchor')).toBe(true);
  });
  it('is deterministic in repeated complete runs and reverse-seek probes', () => {
    const a = runStudioProof('good'),
      b = runStudioProof('good');
    expect(a.coverage.deterministic).toBe(true);
    expect(a).toEqual(b);
  });
});
