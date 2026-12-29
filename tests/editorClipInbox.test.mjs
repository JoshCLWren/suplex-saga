import { test, expect } from 'vitest';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { clipInbox } from '../tools/move-editor/clip-inbox.mjs';
test('loopback inbox requires a private editor request and exchanges exactly one local result', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'suplex-ref-test-'));
  const server = createServer((req, res) => {
    void clipInbox(req, res, req.url, dir);
  });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const requestId = crypto.randomUUID(),
      clipId = crypto.randomUUID();
    const message = {
      kind: 'suplex-clip-request',
      request: { version: 1, requestId, clipId, moveId: 'test', start: { id: 'test' } },
      clip: { mime: 'image/gif', base64: 'R0lG' },
    };
    const headers = { 'content-type': 'application/json', 'x-suplex-editor': 'clip-job-v1' };
    const opts = { method: 'POST', headers, body: JSON.stringify(message) };
    expect(
      (await fetch(base + '/clip-drafts/queue', { ...opts, headers: { ...headers, origin: 'https://example.org' } }))
        .status
    ).toBe(403);
    expect((await fetch(base + '/clip-drafts/queue', opts)).status).toBe(201);
    expect(JSON.parse(await readFile(path.join(dir, requestId, 'request.json'), 'utf8'))).toEqual(message);
    const result = base + '/clip-drafts/' + requestId + '/result';
    expect((await fetch(result, { headers })).status).toBe(202);
    await writeFile(path.join(dir, requestId, 'result.json'), JSON.stringify({ kind: 'example' }));
    expect(await (await fetch(result, { headers })).json()).toEqual({ kind: 'example' });
    expect((await fetch(result)).status).toBe(403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});

test('local inbox and offline bundle can carry a draft with a rule violation for correction', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'suplex-ref-repair-'));
  const server = createServer((req, res) => {
    void clipInbox(req, res, req.url, dir);
  });
  try {
    const good = JSON.parse(await readFile('moves/top_rope_splash.json', 'utf8'));
    const draft = structuredClone(good);
    draft.status = 'draft';
    draft.results[0].poses[0].attacker.hips.from = 'start';
    const requestId = crypto.randomUUID(),
      clipId = crypto.randomUUID();
    const packet = {
      kind: 'suplex-clip-request',
      request: { version: 1, requestId, clipId, moveId: draft.id, start: draft },
      clip: {
        name: 'reference.gif',
        mime: 'image/gif',
        base64: 'R0lGODlhAQABAIAAAAAAAP///yH5BAEFAAAALAAAAAABAAEAAAICRAEAOw==',
      },
    };
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const headers = { 'content-type': 'application/json', 'x-suplex-editor': 'clip-job-v1' };
    expect(
      (await fetch(base + '/clip-drafts/queue', { method: 'POST', headers, body: JSON.stringify(packet) })).status
    ).toBe(201);
    const queued = path.join(dir, requestId, 'request.json'),
      unpacked = path.join(dir, 'unpacked');
    expect(JSON.parse(await readFile(queued, 'utf8'))).toEqual(packet);
    const cli = (action, ...args) =>
      execFileSync(process.execPath, ['tools/moves/clip-request.mjs', action, ...args], { encoding: 'utf8' });
    cli('unpack', queued, unpacked);
    const movePath = path.join(unpacked, draft.id + '.json');
    expect(JSON.parse(await readFile(movePath, 'utf8'))).toEqual(draft);
    good.status = 'draft';
    await writeFile(movePath, JSON.stringify(good));
    const returned = path.join(dir, requestId, 'result.json');
    cli('pack', unpacked, returned);
    expect(await (await fetch(base + '/clip-drafts/' + requestId + '/result', { headers })).json()).toEqual({
      kind: 'suplex-clip-result',
      requestId,
      clipId,
      move: good,
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
