import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { sampleScalar } from '../src/choreography/scalarTrack';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { rig } from './support/rig';

function example() {
  const r = readMove(fixture);
  if (!r.ok) throw Error(r.problems.join('; '));
  const move = structuredClone(r.move),
    result = move.results[0];
  for (const p of result.poses) p.attacker.head = { nod: 0, turn: 0 };
  for (const o of move.sizeOverrides)
    if (o.result === result.id && o.who === 'attacker') o.man.head = { nod: 0, turn: 0 };
  const end = result.poses.at(-1)!.seconds;
  result.headTracks = [
    {
      id: 'nod',
      who: 'attacker',
      kind: 'head_nod',
      keys: [
        { seconds: 0, ease: 'steady', value: 0 },
        { seconds: 0.2, ease: 'speed_up', value: 40 },
        { seconds: end, ease: 'steady', value: 0 },
      ],
    },
    {
      id: 'turn',
      who: 'attacker',
      kind: 'head_turn',
      keys: [
        { seconds: 0, ease: 'steady', value: 0 },
        { seconds: 0.4, ease: 'steady', value: -40 },
        { seconds: end, ease: 'steady', value: 0 },
      ],
    },
  ];
  return { move, result };
}
test('generic scalar track follows its own easing and absolute clock, clamped at start and end', () => {
  const track = [
    { seconds: 0, ease: 'hold', value: 4 },
    { seconds: 0.3, ease: 'square', value: 8 },
    { seconds: 0.9, ease: 'hold', value: 12 },
  ];
  const ease = (kind: string, t: number) => (kind === 'square' ? t * t : 0);
  expect(sampleScalar(track, -10, ease)).toBe(4);
  expect(sampleScalar(track, 0.15, ease)).toBe(5);
  expect(sampleScalar(track, 0.3, ease)).toBe(8);
  expect(sampleScalar(track, 0.8, ease)).toBe(8);
  expect(sampleScalar(track, 5, ease)).toBe(12);
});
test('independent nod and turn have their own clocks, not the body timeline easing', () => {
  const { move, result } = example();
  expect(readMove(move).ok).toBe(true);
  const original = structuredClone(move);
  delete original.results[0].headTracks;
  const before = momentAt(original, original.results[0], 0.1, 'medium', 'medium');
  const snapshot = JSON.stringify(move);
  const at = momentAt(move, result, 0.1, 'medium', 'medium');
  expect(at.share).toBe(before.share);
  expect(at.from.attacker.head).toEqual({ nod: 10, turn: -10 });
  expect(at.to.attacker.head).toEqual({ nod: 10, turn: -10 });
  expect(at.from.attacker.hips).toEqual(before.from.attacker.hips);
  expect(at.from.defender).toEqual(before.from.defender);
  expect(at.drivenHeads).toEqual(['attacker']);
  expect(JSON.stringify(move)).toEqual(snapshot);
  const men = { attacker: rig(), defender: rig() },
    draw = filePlayback(men, move, result);
  draw.draw(100);
  const rotated = men.attacker.turned('Head');
  draw.draw(300);
  expect(men.attacker.turned('Head')).not.toEqual(rotated);
  draw.draw(10);
  draw.draw(100);
  expect(men.attacker.turned('Head')).toEqual(rotated);
  const legacy = { attacker: rig(), defender: rig() },
    play = filePlayback(legacy, original, original.results[0]);
  play.draw(100);
  expect(legacy.attacker.turned('Head')).not.toEqual(rotated);
  expect(legacy.attacker.at('pelvis')).toEqual(men.attacker.at('pelvis'));
});
test('ownership, time ordering, endpoint coverage and angular limits fail closed against base poses and size overrides', () => {
  const invalid = [
    (data: ReturnType<typeof example>) =>
      data.result.headTracks!.push({ ...structuredClone(data.result.headTracks![0]), id: 'other' }),
    (data: ReturnType<typeof example>) => (data.result.headTracks![0].keys[1].value = 76),
    (data: ReturnType<typeof example>) => (data.result.headTracks![1].keys[1].value = -81),
    (data: ReturnType<typeof example>) => (data.result.headTracks![0].keys[1].seconds = 0),
    (data: ReturnType<typeof example>) => (data.result.headTracks![0].keys[0].seconds = 0.01),
    (data: ReturnType<typeof example>) => (data.result.headTracks![0].keys.at(-1)!.seconds -= 0.01),
    (data: ReturnType<typeof example>) => (data.result.poses[0].attacker.head.nod = 1),
    (data: ReturnType<typeof example>) => {
      const o = data.move.sizeOverrides[0];
      o.who = 'attacker';
      o.man.head.turn = 1;
    },
  ];
  for (const change of invalid) {
    const d = example();
    change(d);
    expect(readMove(d.move).ok).toBe(false);
  }
});
