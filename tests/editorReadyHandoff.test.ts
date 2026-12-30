import { afterEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { handoffReady } from '../tools/moves/editorReadyHandoff';
const checked = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
if (!checked.ok) throw new Error(checked.problems.join('\n'));
const move = checked.move;
move.status = 'ready';
afterEach(() => vi.unstubAllGlobals());

test('hosted and LAN editors never send the Ready file without a private local adapter', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  for (const hostname of ['claude.ai', '192.168.1.8']) {
    vi.stubGlobal('location', { hostname, protocol: 'https:' });
    expect(await handoffReady(move)).toEqual({ kind: 'manual' });
  }
  vi.stubGlobal('location', { hostname: '127.0.0.1', protocol: 'http:', pathname: '/editor/' });
  expect(await handoffReady(move)).toEqual({ kind: 'manual' });
  expect(send).not.toHaveBeenCalled();
});

test('loopback reports only an exact matching valid receipt, never failed or unrelated responses', async () => {
  vi.stubGlobal('location', { hostname: '127.0.0.1', protocol: 'http:' });
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  send.mockResolvedValueOnce(new Response('failed', { status: 500 }));
  await expect(handoffReady(move)).rejects.toThrow(/failed/);
  send.mockResolvedValueOnce(Response.json({ id: 'different', receipt: 'a'.repeat(64), created: true }));
  await expect(handoffReady(move)).rejects.toThrow(/No valid/);
  send.mockResolvedValueOnce(Response.json({ id: move.id, receipt: 'b'.repeat(64), created: false }));
  expect(await handoffReady(move)).toEqual({
    kind: 'queued',
    value: { id: move.id, receipt: 'b'.repeat(64), created: false },
  });
  expect(send).toHaveBeenLastCalledWith('/ready-moves/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-suplex-editor': 'ready-move-v1' },
    body: JSON.stringify(move),
  });
});
