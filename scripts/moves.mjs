// Every built 3D move in your browser: `pnpm moves`. Reload the page to see a move built since.
// `pnpm moves --no-open` only serves. PORT picks the port; if it is taken, any free one is used.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtMoves, clipTimes, readCatalog, renderPage } from '../tools/move-viewer/moves.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

const server = http.createServer(async (request, response) => {
  const send = (status, type, content) =>
    response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(content);
  try {
    const url = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const catalog = readCatalog(root);
    const clips = builtMoves(catalog, new Map()).map((move) => move.clip);
    if (url === '/') return send(200, 'text/html; charset=utf-8', renderPage(catalog, clipTimes(root, clips)));
    // only the clips the catalog names are served
    if (!clips.includes(url.slice(1))) return send(404, 'text/plain', 'Not found');
    return send(200, 'image/gif', await readFile(path.join(root, url)));
  } catch (error) {
    return send(error.code === 'ENOENT' ? 404 : 500, 'text/plain', String(error.message));
  }
});

function open(url) {
  const [command, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  // no browser here: the address is printed, so nothing else to do
  spawn(command, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  server.listen(0, '127.0.0.1');
});
server.on('listening', () => {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(`3D moves: ${url}  (Ctrl+C to stop)`);
  if (!process.argv.includes('--no-open')) open(url);
});
server.listen(Number(process.env.PORT ?? 8002), '127.0.0.1');
