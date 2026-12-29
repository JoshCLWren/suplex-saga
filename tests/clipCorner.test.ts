import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { ringAt } from '../src/scenes/three/fromFile/limbs';
import { clipPlace, ringTarget, hipsOrigin, originX, ringSpanAt, type RingSpan } from '../tools/moves/fromClipCorner';
import { add, type Vec } from '../src/data/moveFile/vec';
const origin = { middle: 1.545, corner: 0, category: 'diving' };
test('diving coordinates preserve source height at different wrestler sizes and attach to the actual post', () => {
  expect(originX(origin)).toBe(1.5);
  expect(clipPlace(origin, [-0.06, 1.88, 0], 1.1, 1.2, 'corner')).toEqual({
    from: 'corner',
    forward: -0.05,
    up: 1.88,
    right: 0,
  });
  expect(clipPlace({ middle: 0.6, category: 'slam' }, [0.8, 1.2, 0.5], 1, 1.2, 'start')).toEqual({
    from: 'start',
    forward: 0.2,
    up: 1,
    right: 0.5,
  });
  const point = ringTarget(origin, 'top_turnbuckle', [0.06, 1.35, 0.1]);
  const offset: Vec = [point.offset.forward, point.offset.up, point.offset.right];
  expect(add(ringAt(point.part, -1.5), offset)).toEqual([-1.44, 1.35, 0.1]);
});
test('generated opening passes reader with named pad and release, old start-relative opening fails', () => {
  const parsed = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const file = parsed.move,
    r = file.results[0],
    p = r.poses[0];
  const spans: RingSpan[] = [
    { id: 'left', who: 'attacker', limb: 'leftFoot', part: 'top_turnbuckle', from: 0, to: 0.8, touches: 'sole' },
  ];
  p.attacker.hips = clipPlace(origin, [-0.06, 1.88, 0], 1, 1, hipsOrigin(origin, 'attacker', 0, spans));
  p.attacker.leftFoot.target = ringTarget(origin, 'top_turnbuckle', [0.04, 1.35, -0.1]);
  p.attacker.rightFoot.target = ringTarget(origin, 'top_turnbuckle', [0.04, 1.35, 0.1]);
  expect(readMove(file).ok).toBe(true);
  expect(ringSpanAt(spans, 'attacker', 'leftFoot', 0.8)?.id).toBe('left');
  expect(ringSpanAt(spans, 'attacker', 'leftFoot', 0.81)).toBeUndefined();
  expect(hipsOrigin(origin, 'attacker', 0.81, spans)).toBe('start');
  p.attacker.hips.from = 'start';
  expect(readMove(file).ok).toBe(false);
});
