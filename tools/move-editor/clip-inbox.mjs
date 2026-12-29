// Private file rendezvous for the local dev editor. No agent service, network upload or directory listing.
import { homedir } from 'node:os';
import path from 'node:path';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const inboxRoot = () => path.join(homedir(), '.local', 'share', 'suplex-saga', 'clip-jobs');
function local(request) {
  const host = request.headers.host ?? '';
  if (!/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(host)) return false;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)) return false;
  // Normal JSON fetch from the editor, never a third-party form, cross-site fetch or DNS-rebound origin.
  if (
    request.headers.origin &&
    request.headers.origin !== 'http://' + host &&
    request.headers.origin !== 'https://' + host
  )
    return false;
  return (
    request.headers['x-suplex-editor'] === 'clip-job-v1' &&
    !['cross-site', 'same-site'].includes(request.headers['sec-fetch-site'])
  );
}
async function readPacket(request) {
  const limit = 35 * 1024 * 1024;
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error('Reference request exceeds the size limit');
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8')),
    r = data.request;
  if (
    data.kind !== 'suplex-clip-request' ||
    r?.version !== 1 ||
    !idPattern.test(r.requestId) ||
    !idPattern.test(r.clipId) ||
    typeof r.moveId !== 'string' ||
    !/^[a-z][a-z0-9_]*$/.test(r.moveId) ||
    r.start?.id !== r.moveId ||
    !['image/gif', 'video/webm', 'video/mp4', 'video/quicktime'].includes(data.clip?.mime) ||
    typeof data.clip.base64 !== 'string' ||
    !data.clip.base64.length ||
    data.clip.base64.length > 32 * 1024 * 1024
  )
    throw new Error('Invalid clip request');
  return data;
}
export async function clipInbox(request, response, url, root = inboxRoot()) {
  if (!url.startsWith('/clip-drafts/')) return false;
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
  if (!local(request)) return send(403, { message: 'Use the loopback editor on this computer or export a request.' });
  try {
    if (url === '/clip-drafts/queue' && request.method === 'POST') {
      if (!request.headers['content-type']?.startsWith('application/json'))
        return send(415, { message: 'Expected JSON' });
      const data = await readPacket(request),
        id = data.request.requestId;
      await mkdir(root, { recursive: true, mode: 0o700 });
      const dir = path.join(root, id);
      await mkdir(dir, { mode: 0o700 });
      await writeFile(path.join(dir, 'request.json'), JSON.stringify(data), { flag: 'wx', mode: 0o600 });
      return send(201, { id });
    }
    const id = url.split('/')[2];
    if (idPattern.test(id) && url === '/clip-drafts/' + id + '/result' && request.method === 'GET') {
      const p = path.join(root, id, 'result.json');
      try {
        if ((await stat(p)).size > 8 * 1024 * 1024) throw new Error('Returned file exceeds the size limit.');
        return send(200, JSON.parse(await readFile(p, 'utf8')));
      } catch (e) {
        if (e?.code === 'ENOENT') return send(202, { message: 'No returned draft yet.' });
        throw e;
      }
    }
    return send(404, { message: 'Unknown reference job operation' });
  } catch (error) {
    return send(400, { message: error.message ?? 'Invalid reference job' });
  }
}
