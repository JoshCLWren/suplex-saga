import { NumberKeyframeTrack, InterpolateLinear } from 'three';
import { solveContacts, type Contact, type Point3 } from '../../../src/choreography/contactSolver';
import { compilePivot, DANCER, RIBBON } from './pivotSource';
import { anchorIds, studioRig, type StudioSample } from './pivotRig';

export type Variant = 'good' | 'short-reach' | 'slipping-grip' | 'missing-anchor';
const tolerance = 0.002,
  floorTolerance = 0.000001;
const contacts: readonly Contact[] = [
  { id: 'planted-sole', a: anchorIds.planted, b: anchorIds.floor, tolerance, hard: true, priority: 0, stiffness: 1 },
  { id: 'ribbon-handle', a: anchorIds.hand, b: anchorIds.grip, tolerance, hard: true, priority: 1, stiffness: 1 },
];

function studioSampler(variant: Variant) {
  const compiled = compilePivot(variant === 'slipping-grip'),
    rig = studioRig();
  const interpolants = new Map(
    compiled.tracks.map((track) => {
      const three = new NumberKeyframeTrack(
        track.actor + '.' + track.channel,
        track.keys.map((k) => k.seconds),
        track.keys.map((k) => k.value),
        InterpolateLinear
      );
      if (!three.validate()) throw Error('Invalid Three.js track ' + track.id);
      return [JSON.stringify([track.actor, track.channel]), three.createInterpolant()];
    })
  );
  function value(actor: string, channel: keyof StudioSample, seconds: number) {
    const i = interpolants.get(JSON.stringify([actor, channel]));
    if (!i) throw Error('Missing track ' + channel);
    const n = Number(i.evaluate(seconds)[0]);
    if (!Number.isFinite(n)) throw Error('Nonfinite scene sample');
    return n;
  }
  const bound = variant === 'short-reach' ? 0.025 : 0.42;
  function sampleAt(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > compiled.duration) throw Error('Outside sample range');
    const sample: StudioSample = {
      heading: value(DANCER, 'heading', seconds),
      freeFootLift: value(DANCER, 'freeFootLift', seconds),
      armLift: value(DANCER, 'armLift', seconds),
      ribbonAngle: value(RIBBON, 'ribbonAngle', seconds),
      gripOffset: value(RIBBON, 'gripOffset', seconds),
    };
    const solution = solveContacts({
      controls: [
        { id: 'root-x', unit: 'metres', initial: 0, min: -bound, max: bound, step: 0.02 },
        { id: 'root-z', unit: 'metres', initial: 0, min: -bound, max: bound, step: 0.02 },
      ],
      contacts,
      maxEvaluations: 150,
      maxRefinements: 8,
      evaluate: (controls) => rig.evaluate(sample, controls, variant === 'missing-anchor'),
    });
    // Solver probes leave transforms at the last trial; explicitly restore its returned controls before geometry checks.
    const anchors = rig.evaluate(sample, solution.controls, variant === 'missing-anchor'),
      mesh = rig.geometry();
    const rotating = seconds > 0.3 && seconds < 0.9;
    const floor = mesh.leftFloor >= -floorTolerance && mesh.rightFloor >= -floorTolerance;
    const swingClear = !rotating || mesh.rightFloor >= 0.05 - floorTolerance;
    const status =
      !floor || !swingClear || solution.residuals.some((r) => r.hard && r.status === 'unmet')
        ? 'fail'
        : solution.status === 'unknown'
          ? 'unknown'
          : 'pass';
    return {
      seconds,
      sample,
      mesh,
      anchors: Object.fromEntries(anchors),
      status,
      floor,
      swingClear,
      rotating,
      rootBound: bound,
      solve: {
        status: solution.status,
        stop: solution.stop,
        evaluations: solution.evaluations,
        initial: solution.initial,
        residuals: solution.residuals,
        controls: Object.fromEntries(solution.controls),
      },
    };
  }
  // All independent channel keys PLUS a fixed 30Hz sample grid. No interpolation/coverage claim between sample points.
  const times = [
    ...new Set([
      ...compiled.tracks.flatMap((t) => t.keys.map((k) => k.seconds)),
      ...Array.from({ length: Math.floor(compiled.duration * 30) + 1 }, (_, i) => i / 30),
    ]),
  ].sort((a, b) => a - b);
  return { compiled, rig, sampleAt, times };
}
export function runStudioProof(variant: Variant) {
  const sampler = studioSampler(variant);
  try {
    const { compiled, times } = sampler;
    const samples = times.map((t) => sampler.sampleAt(t));
    // Reverse seek and repeated samples must give exactly same evaluated state, without animation cursor history.
    const seekTimes = [0, 0.73, 1.5, 0.3, 0.73];
    const seek = seekTimes.map((t) => sampler.sampleAt(t));
    const deterministic =
      JSON.stringify(seek[1]) === JSON.stringify(seek[4]) &&
      JSON.stringify(samples.find((s) => s.seconds === 0.73)) === JSON.stringify(seek[1]);
    const count = (status: string) => samples.filter((s) => s.status === status).length;
    const maxResidual = (id: string, phase: 'initial' | 'residuals') => {
      const measured = samples.flatMap((s) =>
        s.solve[phase].flatMap((r) => (r.id === id && r.distance !== undefined ? [r.distance] : []))
      );
      return measured.length ? Math.max(...measured) : null;
    };
    const distinct = (p: Point3) => p.map((v) => v.toFixed(6)).join(',');
    const worst = samples.reduce((a, b) => (a.solve.evaluations >= b.solve.evaluations ? a : b));
    return {
      variant,
      source: {
        direct: compiled.direct,
        choices: compiled.choices,
        chosen: compiled.chosen,
        authored: compiled.authored,
        origins: compiled.resolved.map((k) => ({ id: k.id, seconds: k.seconds, origin: k.origin })),
        budget: compiled.budget,
        tracks: compiled.tracks.map((t) => ({
          id: t.id,
          actor: t.actor,
          channel: t.channel,
          keyTimes: t.keys.map((k) => k.seconds),
          sources: t.keys.map((k) => k.source),
        })),
      },
      coverage: {
        samples: samples.length,
        sourceKeyTimes: new Set(compiled.tracks.flatMap((t) => t.keys.map((k) => k.seconds))).size,
        gridHz: 30,
        passed: count('pass'),
        failed: count('fail'),
        unknown: count('unknown'),
        deterministic,
      },
      metrics: {
        plantInitialMax: maxResidual('planted-sole', 'initial'),
        plantFinalMax: maxResidual('planted-sole', 'residuals'),
        gripFinalMax: maxResidual('ribbon-handle', 'residuals'),
        floorMin: Math.min(...samples.flatMap((s) => [s.mesh.leftFloor, s.mesh.rightFloor])),
        swingMin: Math.min(...samples.filter((s) => s.rotating).map((s) => s.mesh.rightFloor)),
        maxEvaluations: worst.solve.evaluations,
        distinctRibbonTipPoints: new Set(samples.map((s) => distinct(s.mesh.ribbonTip))).size,
      },
      samples,
    };
  } finally {
    sampler.rig.dispose();
  }
}
