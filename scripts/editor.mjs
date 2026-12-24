// The move editor on this machine: `pnpm editor`, then http://127.0.0.1:8001. Save writes into src/data/moves.
// HOST=0.0.0.0 opens it to the network; anyone who can reach it can then change the game's moves.
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { readSaves, writeCut, writeMove } from './editor-saves.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const data = path.join(root, 'src/data/moves');
const art = path.join(root, 'assets/sprites/doll') + path.sep;
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8001);
const bundle = await esbuild.context({ absWorkingDir: root, entryPoints: ['tools/move-editor/main.ts'], outfile: 'editor.js', bundle: true, format: 'iife', charset: 'utf8', write: false, logLevel: 'error' });
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };

async function body(request) {
  let text = '';
  for await (const chunk of request) {
    text += chunk;
    if (text.length > 1e6) throw new Error('Too big');
  }
  return JSON.parse(text);
}

http
  .createServer(async (request, response) => {
    const send = (status, type, content) => response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(content);
    try {
      const url = decodeURIComponent(new URL(request.url, 'http://x').pathname);
      if (request.method === 'PUT') {
        // another website cannot send this type here without asking first, and it is never told yes
        if (request.headers['content-type'] !== 'application/json') return send(415, 'text/plain', 'JSON only');
        const [, kind, name] = url.match(/^\/api\/(moves|cuts)\/([^/]+)$/) ?? [];
        if (!kind) return send(404, 'text/plain', 'No such thing');
        const sent = await body(request);
        if (kind === 'moves') writeMove(data, name, sent);
        else writeCut(data, name, sent.loops, sent.savedAt);
        return send(200, types['.json'], '{}');
      }
      if (url === '/api/saves') return send(200, types['.json'], JSON.stringify(readSaves(data)));
      if (url === '/editor.js') return send(200, types['.js'], (await bundle.rebuild()).outputFiles[0].text);
      const file = url === '/' ? path.join(root, 'tools/move-editor/index.html') : path.join(root, url);
      if (url !== '/' && !file.startsWith(art)) return send(404, 'text/plain', 'Not found');
      return send(200, types[path.extname(file)] ?? 'application/octet-stream', await readFile(file));
    } catch (error) {
      return send(error.code === 'ENOENT' ? 404 : 400, 'text/plain', String(error.message));
    }
  })
  .listen(port, host, () => console.log(`Move editor: http://${host}:${port}`));
