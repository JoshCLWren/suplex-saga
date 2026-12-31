import { describe, expect, it } from 'vitest';
import { completeMoves, verify } from '../tools/moves/segments/catalogue';
import { boundary, protectedKeys } from '../tools/moves/segments/contracts';
import { phases } from '../tools/moves/segments/phases';
const corpus = completeMoves();
function pick(id: string) {
  const m = corpus.find((m) => m.id === id);
  if (!m) throw Error(id);
  return m;
}
describe('movement library', () => {
  it.each(corpus.map((m) => [m.id]))('exactly reconstructs %s, including every outcome and size override', (id) => {
    verify(pick(id), corpus);
  });
  it('shares guard timing and a parent while keeping four different hands atomic', () => {
    const jab = verify(pick('quick_jabs'), corpus),
      head = verify(pick('headbutt'), corpus);
    expect(jab.libraries).toEqual(head.libraries);
    const binding = head.tree.poses.find((p) => p.id === 'joint_guard_start');
    if (binding?.kind !== 'inherit') throw Error('Expected named inheritance');
    expect(Object.keys(binding.attacker ?? {}).sort()).toEqual(['leftHand', 'rightHand']);
    expect(Object.keys(binding.defender ?? {}).sort()).toEqual(['leftHand', 'rightHand']);
  });
  it('shares actual multi-key aerial segments without substituting the paired poses', () => {
    const a = verify(pick('moonsault'), corpus),
      b = verify(pick('top_rope_shooting_star_press'), corpus);
    const ids = b.libraries[0].segments.filter((s) => s.timeline.length > 1).map((s) => s.id);
    expect(a.libraries[0].segments.filter((s) => ids.includes(s.id)).length).toBeGreaterThan(1);
    expect(a.tree.poses).not.toEqual(b.tree.poses);
  });
  it('derives the held boundary and protected contact from actual authored keys', () => {
    const m = pick('camel_clutch'),
      r = m.results.find((r) => r.id === 'hit');
    if (!r?.heldPose) throw Error('No hold');
    const b = boundary(r, r.heldPose);
    expect(b.held).toBe(true);
    expect(b.contacts.length).toBeGreaterThan(0);
    expect(b.attacker.root).toEqual(b.pose.attacker.hips);
    expect(phases(m.id, r).flatMap((g) => g.keys)).toEqual(r.poses);
    expect(protectedKeys(r, [b.pose], m).held).toBe(r.heldPose);
  });
});

import { classifyBoundary } from '../tools/moves/segments/joins';
it('never equates similar phase names with compatible body positions', () => {
  const a = pick('quick_jabs').results[0],
    b = pick('headbutt').results[0];
  const j = boundary(a, 'start'),
    h = boundary(b, 'start');
  expect(classifyBoundary(j, h, false)).toBe('needs_frame_alignment');
  expect(classifyBoundary(j, h, true)).toBe('needs_pose_fit');
  expect(classifyBoundary(j, j, true)).toBe('same_authored_pose_check_motion');
});
