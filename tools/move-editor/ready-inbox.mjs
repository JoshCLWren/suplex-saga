// Private immutable snapshots for local release review, no automatic publication or agent service.
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import path from 'node:path';
import { mkdir, mkdtemp, readFile, writeFile, link, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { localEditorRequest } from './local-editor-request.mjs';

export const readyInboxRoot = () =>
  process.env.SUPLEX_READY_INBOX ?? path.join(homedir(), '.local', 'share', 'suplex-saga', 'ready-moves');
let checker;
function validation() {
  return (checker ??= build({
    entryPoints: [fileURLToPath(new URL('../../src/data/moveFile/check.ts', import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  }).then((code) => import('data:text/javascript;base64,' + Buffer.from(code.outputFiles[0].text).toString('base64'))));
}

async function readPacket(request) {
  const limit = 8 * 1024 * 1024;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error('Ready move exceeds the size limit.');
    chunks.push(chunk);
  }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const checked = (await validation()).readMove(value);
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  if (checked.move.status !== 'ready') throw new Error('Only strictly valid Ready moves can enter the handoff.');
  return checked.move;
}

async function store(root, move) {
  const content = JSON.stringify(move, null, 2) + '\n';
  const receipt = createHash('sha256').update(content).digest('hex');
  const target = path.join(root, receipt + '.json');
  await mkdir(root, { recursive: true, mode: 0o700 });
  // Publish via an exclusive hard link only after the entire file is written. Concurrent/repeated
  // requests for the exact same content share one receipt without changing any existing snapshot.
  const temp = await mkdtemp(path.join(root, '.pending-'));
  try {
    const staged = path.join(temp, 'move.json');
    await writeFile(staged, content, { flag: 'wx', mode: 0o600 });
    try {
      await link(staged, target);
      return { receipt, created: true };
    } catch (e) {
      if (e?.code !== 'EEXIST' || (await readFile(target, 'utf8')) !== content) throw e;
      return { receipt, created: false };
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function readyInbox(request, response, url, root = readyInboxRoot()) {
  if (!url.startsWith('/ready-moves/')) return false;
  const send = (status, data) => {
    response
      .writeHead(status, {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      })
      .end(JSON.stringify(data));
    return true;
  };
  if (!localEditorRequest(request, 'ready-move-v1'))
    return send(403, { message: 'Use the loopback editor on this computer or export the Ready file.' });
  if (url !== '/ready-moves/queue' || request.method !== 'POST')
    return send(404, { message: 'Unknown Ready handoff operation' });
  if (!request.headers['content-type']?.startsWith('application/json')) return send(415, { message: 'Expected JSON' });
  let move;
  try {
    move = await readPacket(request);
  } catch (e) {
    return send(400, { message: e.message ?? 'Invalid Ready move' });
  }
  try {
    const { receipt, created } = await store(root, move);
    return send(created ? 201 : 200, { id: move.id, receipt, created });
  } catch {
    return send(500, { message: 'Could not queue the Ready file. Export it or retry Ready.' });
  }
}
