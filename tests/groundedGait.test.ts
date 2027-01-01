import { expect, it } from 'vitest';
import { completeMoves } from '../tools/moves/segments/catalogue';
import { glideCandidates } from '../tools/moves/segments/glideCandidates';

function fixture() {
  const move = completeMoves().find((m) => m.id === 'running_lariat');
  const hit = move?.results.find((r) => r.id === 'hit');
  if (!hit?.poses.length) throw Error('Missing Running Lariat fixture');
  const a = structuredClone(hit.poses[0]);
  const b = structuredClone(a);
  b.id = 'catch';
  b.seconds = a.seconds + 0.28;
  for (const { pose, forward, left, right } of [
    { pose: a, forward: 0.42, left: 0.3, right: 0.56 },
    { pose: b, forward: 0.3, left: 0.2, right: 0.42 },
  ]) {
    pose.defender.hips = { from: 'start', up: 0.92, forward, right: 0 };
    const feet: ('leftFoot' | 'rightFoot')[] = ['leftFoot', 'rightFoot'];
    for (const foot of feet) {
      pose.defender[foot].touches = 'sole';
      pose.defender[foot].slides = 'yes';
      pose.defender[foot].target = {
        kind: 'space',
        from: 'start',
        forward: foot === 'leftFoot' ? left : right,
        up: 0,
        right: 0,
      };
    }
  }
  return { ...hit, poses: [a, b] };
}
it('reports the two-sole glide measured at the opening of the tilt-a-whirl catch', () => {
  const result = fixture();
  const findings = glideCandidates(result);
  expect(findings).toHaveLength(1);
  expect(findings[0]).toMatchObject({ role: 'defender', to: 'catch' });
  expect(findings[0].left).toBeCloseTo(0.1);
  expect(findings[0].right).toBeCloseTo(0.14);
});
it('does not flag a support transfer that keeps one foot planted', () => {
  const result = fixture();
  result.poses[1].defender.leftFoot.target = result.poses[0].defender.leftFoot.target;
  expect(glideCandidates(result)).toEqual([]);
});
it('does not compare feet across coordinate frames', () => {
  const result = fixture();
  const t = result.poses[1].defender.leftFoot.target;
  if (t.kind !== 'space') throw Error('Expected space target');
  t.from = 'corner';
  expect(glideCandidates(result)).toEqual([]);
});
