import { test, expect } from 'vitest';
import { createServer, request } from 'node:http';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { readMove } from '../src/data/moveFile/check';
import { readyInbox } from '../tools/move-editor/ready-inbox.mjs';

test('Ready handoff is local, strictly validated, immutable and idempotent by exact content', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'suplex-ready-test-'));
  const root = path.join(dir, 'ready');
  const server = createServer((req, res) => {
    void readyInbox(req, res, req.url ?? '/', root);
  });
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected loopback server');
    const base = 'http://127.0.0.1:' + address.port + '/ready-moves/queue';
    const headers = { 'content-type': 'application/json', 'x-suplex-editor': 'ready-move-v1' };
    const checked = readMove(JSON.parse(await readFile('tests/fixtures/body_slam.json', 'utf8')));
    if (!checked.ok) throw new Error(checked.problems.join('\n'));
    const ready = checked.move;
    ready.status = 'ready';
    const post = (move: unknown, extra: Record<string, string> = {}) =>
      fetch(base, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(move) });
    expect((await post(ready, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(ready, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await post(ready, { 'x-suplex-editor': 'clip-job-v1' })).status).toBe(403);
    const rebound = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(base, { method: 'POST', headers: { ...headers, host: 'evil.example' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end(JSON.stringify(ready));
    });
    expect(rebound).toBe(403);
    expect((await post({ ...ready, status: 'draft' })).status).toBe(400);
    expect((await post({ ...ready, id: '../wrong' })).status).toBe(400);
    const missing = structuredClone(ready);
    missing.results = missing.results.filter((r) => r.id !== 'blocked');
    expect((await post(missing)).status).toBe(400);
    expect((await post({ ...ready, results: [], sizeOverrides: [] })).status).toBe(400);
    const invalid = structuredClone(ready);
    invalid.results[0].poses[0].attacker.hips.up = -1;
    expect((await post(invalid)).status).toBe(400);
    await expect(readdir(root)).rejects.toMatchObject({ code: 'ENOENT' });
    const both = await Promise.all([post(ready), post(ready)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    const readReceipt = async (res: Response) => {
      const value: unknown = await res.json();
      if (
        !value ||
        typeof value !== 'object' ||
        !('id' in value) ||
        typeof value.id !== 'string' ||
        !('receipt' in value) ||
        typeof value.receipt !== 'string' ||
        !('created' in value) ||
        typeof value.created !== 'boolean'
      )
        throw new Error('Expected receipt');
      return { id: value.id, receipt: value.receipt, created: value.created };
    };
    const [one, two] = await Promise.all(both.map(readReceipt));
    expect(one.id).toBe(ready.id);
    expect(two.id).toBe(ready.id);
    expect(one.receipt).toBe(two.receipt);
    expect(one.created).not.toBe(two.created);
    const original = path.join(root, one.receipt + '.json');
    const bytes = await readFile(original, 'utf8');
    expect(JSON.parse(bytes)).toEqual(ready);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(one.receipt);
    if (process.platform !== 'win32') {
      expect((await stat(root)).mode & 0o777).toBe(0o700);
      expect((await stat(original)).mode & 0o777).toBe(0o600);
    }
    const next = { ...ready, name: 'Edited slam' };
    const newer = await post(next);
    expect(newer.status).toBe(201);
    const newReceipt = (await readReceipt(newer)).receipt;
    expect(newReceipt).not.toBe(one.receipt);
    expect(JSON.parse(await readFile(path.join(root, newReceipt + '.json'), 'utf8'))).toEqual(next);
    expect(await readFile(original, 'utf8')).toBe(bytes);
    expect((await readdir(root)).sort()).toEqual([one.receipt + '.json', newReceipt + '.json'].sort());
    expect((await fetch(base, { headers })).status).toBe(404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});
