// Offline exchange: only create new files in an explicit local directory. Never upload or execute bundle content.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const [, , action, ...args] = process.argv;
if (action === 'unpack' && args.length === 2) {
  const [bundle, dir] = args,
    data = JSON.parse(await readFile(bundle, 'utf8')),
    r = data.request,
    c = data.clip;
  const ext = { 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[c?.mime];
  if (
    data.kind !== 'suplex-clip-request' ||
    r?.version !== 1 ||
    !ext ||
    typeof c?.base64 !== 'string' ||
    c.base64.length > 34 * 1024 * 1024 ||
    typeof r.moveId !== 'string' ||
    !/^[a-z][a-z0-9_]*$/.test(r.moveId) ||
    r.start?.id !== r.moveId ||
    typeof r.requestId !== 'string' ||
    typeof r.clipId !== 'string'
  )
    throw Error('Invalid clip request');
  const bytes = Buffer.from(c.base64, 'base64');
  if (!bytes.length || bytes.length > 24 * 1024 * 1024) throw Error('Invalid clip size');
  // Never use the uploaded file name as a path.
  await mkdir(dir);
  await writeFile(path.join(dir, 'reference.' + ext), bytes, { flag: 'wx' });
  await writeFile(path.join(dir, r.moveId + '.json'), JSON.stringify({ ...r.start, status: 'draft' }, null, 2) + '\n', {
    flag: 'wx',
  });
  await writeFile(
    path.join(dir, 'request.json'),
    JSON.stringify({ requestId: r.requestId, clipId: r.clipId, moveId: r.moveId, media: 'reference.' + ext }, null, 2) +
      '\n',
    { flag: 'wx' }
  );
  console.log('Extracted reference.' + ext + ', request.json and ' + r.moveId + '.json into ' + dir);
} else if (action === 'pack' && args.length === 2) {
  const [dir, out] = args,
    r = JSON.parse(await readFile(path.join(dir, 'request.json'), 'utf8'));
  if (!/^[a-z][a-z0-9_]*$/.test(r.moveId) || typeof r.requestId !== 'string' || typeof r.clipId !== 'string')
    throw Error('Invalid request');
  const move = JSON.parse(await readFile(path.join(dir, r.moveId + '.json'), 'utf8'));
  if (move.id !== r.moveId || move.status !== 'draft') throw Error('Expected the requested move, marked draft');
  await writeFile(
    out,
    JSON.stringify({ kind: 'suplex-clip-result', requestId: r.requestId, clipId: r.clipId, move }, null, 2) + '\n',
    { flag: 'wx' }
  );
  console.log('Packed draft: ' + out);
} else
  throw Error('Usage: node tools/moves/clip-request.mjs unpack <bundle.json> <new-dir> | pack <dir> <new-result.json>');
