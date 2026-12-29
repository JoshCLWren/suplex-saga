import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { gifParts } from '../tools/moves/reference/gifFrames';
import { videoTimes, frameAt, referenceIndex } from '../tools/moves/reference/movieFrames';
import { clipType, returnedDraft, type DraftRequest, type Attachment } from '../tools/moves/reference/store';
const buffer = (a: number[]) => Uint8Array.from(a).buffer;
const enc = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const be = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const box = (s: string, ...data: number[][]) => [...be(data.flat().length + 8), ...enc(s), ...data.flat()];
test('GIF has native variable frame holds; damaged subblocks and huge dimensions rejected before decode', () => {
  const bytes = [...enc('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
  for (const d of [5, 17]) bytes.push(0x21, 0xf9, 4, 0, d, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0);
  bytes.push(0x3b);
  expect(gifParts(buffer(bytes)).frames.map((f) => f.delay)).toEqual([0.05, 0.17]);
  expect(() => gifParts(buffer(bytes.slice(0, -3)))).toThrow();
  bytes[6] = bytes[7] = bytes[8] = bytes[9] = 255;
  expect(() => gifParts(buffer(bytes))).toThrow();
});
test('MP4 presentation timestamps respect variable durations, reordered B frames and edit-list origin', () => {
  const times = box('stts', be(0), be(3), be(1), be(100), be(1), be(200), be(1), be(100));
  const ctts = box('ctts', be(0), be(3), be(1), be(100), be(1), be(250), be(1), be(0));
  const mdhd = box('mdhd', be(0), be(0), be(0), be(1000));
  const edit = box('edts', box('elst', be(0), be(1), be(400), be(100), be(65536)));
  const bytes = box(
    'moov',
    box('mvhd', be(0), be(0), be(0), be(1000)),
    box('trak', edit, box('mdia', mdhd, box('hdlr', be(0), be(0), enc('vide')), box('minf', box('stbl', times, ctts))))
  );
  const t = videoTimes(buffer(bytes), 'video/mp4');
  expect(t).toHaveLength(3);
  expect(t[1]).toBeCloseTo(0.2);
  expect(t[2]).toBeCloseTo(0.25);
  expect(frameAt(t, 0.21)).toBe(1);
  expect(() => videoTimes(buffer(bytes.slice(0, -2)), 'video/mp4')).toThrow();
});
test('returned file must be a valid draft for the active move, clip and request', () => {
  const doc = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!doc.ok) throw Error('Bad example.');
  const move = doc.move;
  move.status = 'draft';
  const c: Attachment = {
    moveId: move.id,
    clipId: 'a',
    name: 'file.gif',
    mime: 'image/gif',
    bytes: new Blob(),
    attachedAt: 'now',
  };
  const r: DraftRequest = {
    version: 1,
    moveId: move.id,
    clipId: 'a',
    requestId: 'one',
    requestedAt: 'now',
    start: move,
  };
  const msg = {
    kind: 'suplex-clip-result',
    clipId: 'a',
    requestId: 'one',
    move,
  };
  expect(returnedDraft(msg, r, c)).toEqual(move);
  for (const change of [
    { requestId: 'old' },
    { clipId: 'b' },
    { move: { ...move, status: 'ready' } },
    { move: { ...move, id: 'another' } },
  ])
    expect(() => returnedDraft({ ...msg, ...change }, r, c)).toThrow();
  expect(clipType('my.gif', '')).toBe('image/gif');
  expect(() => clipType('file.html', 'text/html')).toThrow();
});

test('streaming WebM: an unknown-sized Cluster ends at its Segment sibling, not at end of file', () => {
  const element = (id: number[], payload: number[], unknown = false) => [
    ...id,
    unknown ? 0xff : 0x80 + payload.length,
    ...payload,
  ];
  const clusterId = [0x1f, 0x43, 0xb6, 0x75],
    segment = [0x18, 0x53, 0x80, 0x67];
  const tracks = element([0x16, 0x54, 0xae, 0x6b], element([0xae], [...element([0x83], [1]), ...element([0xd7], [1])]));
  const cluster = (at: number, delta: number, unknown: boolean) =>
    element(
      clusterId,
      [
        ...element([0xe7], [at]),
        // A Cluster-looking pattern in the compressed payload must not end the outer Cluster.
        ...element([0xa3], [0x81, 0, delta, 0x80, ...clusterId]),
      ],
      unknown
    );
  const cues = element([0x1c, 0x53, 0xbb, 0x6b], []);
  const file = buffer(
    element(
      segment,
      [...tracks, ...cluster(0, 1, true), ...cluster(50, 2, false), ...cues, ...cluster(100, 3, true)],
      true
    )
  );
  expect(videoTimes(file, 'video/webm')).toEqual([0.001, 0.052, 0.103]);
  expect(frameAt(videoTimes(file, 'video/webm'), 0.104)).toBe(2);
});

test('reference preview can seek before any game timeline, then follows the authored timeline', () => {
  const starts = [0, 0.05, 0.22];
  expect(referenceIndex(starts, 0.4, 0, 0, -1)).toBe(0);
  expect(referenceIndex(starts, 0.4, 0, 0, 1)).toBe(1);
  expect(referenceIndex(starts, 0.4, 0, 0, 99)).toBe(2);
  expect(referenceIndex(starts, 0.4, 0, 2, 2)).toBe(0);
  expect(referenceIndex(starts, 0.4, 0.5, 2, 0)).toBe(1);
  expect(referenceIndex(starts, 0.4, 2, 2, 0)).toBe(2);
});
