// Serves the Move editor: `pnpm editor`, then http://127.0.0.1:8001.
// HOST=0.0.0.0 opens it to the network; PORT changes the port.
import { clipInbox } from './clip-inbox.mjs';
import { readyInbox } from './ready-inbox.mjs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { access, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const editor = path.resolve(root, 'tools/move-editor');
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8001);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
};
const typeOf = (file) => types[path.extname(file)] ?? 'application/octet-stream';

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function listMoves() {
  const dir = path.join(root, 'tools/blender/moves');
  const files = (await readdir(dir)).filter((file) => file.endsWith('.json') && !/\.(sheet|rules)\.json$/.test(file));
  const moves = [];
  for (const file of files) {
    const id = file.slice(0, -5);
    const spec = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
    const frames = [...new Set((spec.keys ?? []).map((key) => key.frame))].sort((a, b) => a - b);
    moves.push({ id, name: id.replace(/_/g, ' '), frames });
  }
  return moves.sort((a, b) => a.id.localeCompare(b.id));
}

createServer(async (request, response) => {
  const send = (status, type, body) =>
    response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);

  const body = async () => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8');
  };
  try {
    const url = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (await clipInbox(request, response, url)) return;
    if (await readyInbox(request, response, url)) return;
    if (url === '/favicon.ico') {
      return send(
        200,
        'image/svg+xml',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#172437"/><path d="M6 10h20v12H6zm0 6h20" stroke="#ffd86e" fill="none" stroke-width="2"/></svg>'
      );
    }
    if (url === '/file-editor') {
      const page = await readFile(path.join(editor, 'file-editor.html'), 'utf8');
      const game = await readFile(path.join(root, 'index.html'), 'utf8');
      const loader = game.match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
      if (!loader?.length) throw new Error('The game model loader was not found');
      return send(
        200,
        types['.html'],
        page.replace('<!-- Loader from the game itself is inserted here by serve.mjs. -->', loader.join(''))
      );
    }
    if (url === '/file-moves.json') {
      const files = await readdir(path.join(root, 'moves'));
      return send(
        200,
        types['.json'],
        JSON.stringify(
          files
            .filter((file) => /^[a-z][a-z0-9_]*\.json$/.test(file))
            .map((file) => file.slice(0, -5))
            .sort()
        )
      );
    }
    if (url === '/file-editor.js') {
      const code = await build({
        entryPoints: [path.join(root, 'tools/moves/editor.entry.ts')],
        bundle: true,
        write: false,
      });
      return send(200, types['.js'], code.outputFiles[0].text);
    }
    if (url === '/') return send(200, types['.html'], await readFile(path.join(editor, 'index.html')));
    if (url === '/moves.json') return send(200, types['.json'], JSON.stringify(await listMoves()));
    if (url === '/save') {
      if (request.method !== 'POST') return send(405, 'text/plain', 'POST a sheet to save it');
      const sheet = JSON.parse(await body());
      const id = sheet.move;
      if (!/^[a-z][a-z0-9_]*$/.test(id ?? '')) return send(400, 'text/plain', 'bad move name');
      const file = path.join(root, 'tools/blender/moves', `${id}.sheet.json`);
      await writeFile(file, JSON.stringify(sheet, null, 1) + '\n');
      return send(200, types['.json'], JSON.stringify({ saved: `tools/blender/moves/${id}.sheet.json` }));
    }
    const local = path.resolve(editor, '.' + url);
    if (local.startsWith(editor + path.sep) && (await exists(local))) {
      return send(200, typeOf(local), await readFile(local));
    }
    const shared = url.startsWith('/assets/') || url.startsWith('/tools/blender/') || url.startsWith('/moves/');
    const file = path.resolve(root, '.' + url);
    if (shared && file.startsWith(root + path.sep) && (await exists(file))) {
      return send(200, typeOf(file), await readFile(file));
    }
    return send(404, 'text/plain', 'Not found');
  } catch (error) {
    return send(500, 'text/plain', String(error.message));
  }
}).listen(port, host, () => console.log(`Move editor: http://${host}:${port}`));
