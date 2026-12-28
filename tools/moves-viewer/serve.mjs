// Serves the built 3D move clips at http://127.0.0.1:8002 and opens the browser: `pnpm moves`.
// Moves and clips come from tools/blender/positions.json; newest first by when the clip was committed.
// PORT overrides the port; HOST=0.0.0.0 opens it to the network; NO_OPEN=1 skips the browser.
import { execFileSync, spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const viewer = path.join(root, 'tools/moves-viewer');
const evidence = path.join(root, 'docs/evidence/blender') + path.sep;
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8002);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gif': 'image/gif',
};

function nameOf(id) {
  const words = id.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function committedAt(relative) {
  try {
    const stamp = execFileSync('git', ['log', '-1', '--format=%ct', '--', relative], {
      cwd: root,
      encoding: 'utf8',
    }).trim();
    if (stamp) return Number(stamp) * 1000;
  } catch {
    // not a git checkout; fall back to the file time
  }
  return 0;
}

async function listMoves() {
  const positions = JSON.parse(await readFile(path.join(root, 'tools/blender/positions.json'), 'utf8'));
  const moves = [];
  for (const [id, entry] of Object.entries(positions)) {
    if (!entry.clip || entry.version == null) continue;
    let time = 0;
    try {
      time = (await stat(path.join(root, entry.clip))).mtimeMs;
    } catch {
      continue; // clip file is missing
    }
    moves.push({
      id,
      name: nameOf(id),
      version: entry.version,
      clip: entry.clip,
      start: entry.start,
      end: entry.end,
      time: committedAt(entry.clip) || time,
    });
  }
  return moves.sort((a, b) => b.time - a.time || a.id.localeCompare(b.id));
}

function openBrowser(url) {
  if (process.env.NO_OPEN) return;
  const platform = process.platform;
  const command = platform === 'darwin' ? 'open' : platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = platform === 'win32' ? ['/c', 'start', '', url] : [url];
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.on('error', () => console.log(`Could not open a browser. Visit ${url}`));
  child.unref();
}

http
  .createServer(async (request, response) => {
    const send = (status, type, content) =>
      response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(content);
    try {
      const url = decodeURIComponent(new URL(request.url, 'http://x').pathname);
      if (url === '/') {
        return send(200, types['.html'], await readFile(path.join(viewer, 'index.html')));
      }
      if (url === '/moves.json') {
        return send(200, types['.json'], JSON.stringify(await listMoves()));
      }
      const file = path.join(root, url);
      if (!file.startsWith(evidence)) return send(404, 'text/plain', 'Not found');
      return send(200, types[path.extname(file)] ?? 'application/octet-stream', await readFile(file));
    } catch (error) {
      return send(error.code === 'ENOENT' ? 404 : 400, 'text/plain', String(error.message));
    }
  })
  .listen(port, host, () => {
    const url = `http://${host}:${port}`;
    console.log(`3D moves: ${url}`);
    openBrowser(url);
  });
