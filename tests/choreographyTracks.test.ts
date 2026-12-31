import { expect, test } from 'vitest';
import { assembleTracks, requireAlignment, type Track, type Tracks } from '../tools/choreography/tracks';
import {
  actorTracks,
  compileActorTracks,
  splitHandTracks,
  alignedHandResult,
  compileHandTracks,
} from '../tools/moves/actorTracks';
import { readMove } from '../src/data/moveFile/check';
import lariat from '../moves/running_lariat.json';
import forearm from '../moves/heavy_forearm.json';

test('solo actor channels remain independent and retain source provenance', () => {
  type Dance = { turn: number; ribbon: string };
  const tracks: Tracks<'dancer', Dance, 'linear' | 'hold'>[] = [
    {
      id: 'turns',
      actor: 'dancer',
      channel: 'turn',
      keys: [
        { id: 'start', seconds: 0, ease: 'linear', value: 0, source: 'spin/start' },
        { id: 'end', seconds: 1, ease: 'linear', value: 360, source: 'spin/end' },
      ],
    },
    {
      id: 'ribbons',
      actor: 'dancer',
      channel: 'ribbon',
      keys: [
        { id: 'start', seconds: 0, ease: 'hold', value: 'low', source: 'ribbon/start' },
        { id: 'up', seconds: 0.2, ease: 'hold', value: 'high', source: 'ribbon/up' },
      ],
    },
  ];
  const owners = [
    { actor: 'dancer', channel: 'turn' },
    { actor: 'dancer', channel: 'ribbon' },
  ] as const;
  const read = (rows: readonly Track<'dancer', 'turn' | 'ribbon', number | string, 'linear' | 'hold'>[]) =>
    assembleTracks(rows, owners, { maxSeconds: 5, maxKeys: 10 });
  expect(read(tracks)).toEqual(read([...tracks].reverse()));
  expect(read(tracks)[0].keys[1].source).toBe('ribbon/up');
  expect(() => requireAlignment(read(tracks))).toThrow('unaligned');
  expect(() => read([...tracks, tracks[0]])).toThrow('conflicting');
  expect(() => read([tracks[0]])).toThrow('missing track');
  const invalid = structuredClone(tracks);
  invalid[0].keys[0].seconds = NaN;
  expect(() => read(invalid)).toThrow('invalid key time');
});

for (const json of [lariat, forearm])
  test(
    json.id +
      ' round-trips through the exact actor-channel adapter without changing outcome metadata or size overrides',
    () => {
      const checked = readMove(json);
      if (!checked.ok) throw Error(checked.problems.join('\n'));
      const m = checked.move,
        tracks = new Map(m.results.map((r) => [r.id, actorTracks(r)]));
      expect(compileActorTracks(m, tracks)).toEqual({ ok: true, move: m });
      expect(compileHandTracks(m, new Map(m.results.map((r) => [r.id, splitHandTracks(r)])))).toEqual({
        ok: true,
        move: m,
      });
      const hit = tracks.get('hit')!;
      if (hit[0].keys.length > 1) {
        hit[0].keys[1].ease = hit[0].keys[1].ease === 'snap' ? 'steady' : 'snap';
        expect(() => compileActorTracks(m, tracks)).toThrow('unaligned');
        hit[0].keys[1].ease = hit[1].keys[1].ease;
        hit[0].keys[1].seconds += 0.00001;
        expect(() => compileActorTracks(m, tracks)).toThrow('unaligned');
      }
    }
  );

test('typed hand channels keep every existing lariat key and reject mismatched wrist timing', () => {
  const checked = readMove(lariat);
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  const result = checked.move.results[0],
    tracks = splitHandTracks(result);
  expect(tracks).toHaveLength(6);
  expect(alignedHandResult(result, tracks)).toEqual(result);
  const hand = tracks.find((t) => t.actor === 'attacker' && t.channel === 'rightHand');
  if (!hand) throw Error('missing right hand');
  hand.keys[1].seconds += 0.0001;
  expect(() => alignedHandResult(result, tracks)).toThrow('unaligned');
});

test('generic registry fails closed on invalid limits and empty owner names', () => {
  const track = {
    id: 'one',
    actor: 'dancer',
    channel: 'yaw',
    keys: [{ id: 'ready', seconds: 0, ease: 'linear', value: 0, source: 'ready' }],
  };
  const owner = { actor: track.actor, channel: track.channel };
  for (const limits of [
    { maxSeconds: NaN, maxKeys: 1 },
    { maxSeconds: 1, maxKeys: NaN },
    { maxSeconds: -1, maxKeys: 1 },
    { maxSeconds: 1, maxKeys: 0 },
    { maxSeconds: 1, maxKeys: 1.5 },
  ])
    expect(() => assembleTracks([track], [owner], limits)).toThrow('invalid track limits');
  expect(() =>
    assembleTracks([{ ...track, actor: '' }], [{ ...owner, actor: '' }], { maxSeconds: 1, maxKeys: 1 })
  ).toThrow('empty actor');
});
