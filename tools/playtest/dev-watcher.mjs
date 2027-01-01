// Run from a disposable clean checkout with dependencies installed and no dist/bundle.js.
// Uses the actual pnpm dev script, not a replacement test server. Linux/macOS process groups.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const source = path.join(root, `src/devWatcherProbe${process.pid}.ts`);
const move = path.join(root, `moves/dev_watcher_probe_${process.pid}.json`);
const asset = path.join(root, `assets/dev-watcher-probe-${process.pid}.png`);
const bundle = path.join(root, 'dist/bundle.js');
assert(!existsSync(bundle), 'Use a clean checkout without a built dist/bundle.js.');
const owned = [];

async function newFile(file, contents) {
  await writeFile(file, contents, { flag: 'wx' });
  owned.push(file);
}
async function availablePort(port = 0) {
  const listener = net.createServer();
  listener.listen(port, '127.0.0.1');
  await once(listener, 'listening');
  const address = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return address.port;
}
const port = await availablePort();
const base = `http://127.0.0.1:${port}`;
let log = '';
let child;
const launches = () => (log.match(/Local:/g) ?? []).length;

async function waitFor(check, reason) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child?.exitCode !== null) throw Error(`${reason}: pnpm dev exited\n${log}`);
    if (await check()) return;
    await delay(100);
  }
  throw Error(`${reason}: timeout\n${log}`);
}
async function reload(change) {
  const before = launches();
  await change();
  await waitFor(() => launches() > before, 'watcher restart');
  const response = await fetch(`${base}/dist/bundle.js`);
  assert.equal(response.status, 200);
  assert(!existsSync(bundle), 'Dev watcher wrote dist/bundle.js');
  return response;
}
async function stop() {
  if (!child?.pid) return;
  // Match the Ctrl-C behavior of a POSIX terminal: notify the entire dev process group.
  const ended = child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : once(child, 'exit');
  try {
    process.kill(-child.pid, 'SIGINT');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
  await Promise.race([
    ended,
    delay(5000).then(() => {
      throw Error('pnpm dev did not stop');
    }),
  ]);
}

async function waitForReleasedPort() {
  // The pnpm parent can exit before the nested nodemon/esbuild children. Require
  // the original listener to release promptly, without starting another server process.
  const deadline = Date.now() + 5000;
  while (true) {
    try {
      assert.equal(await availablePort(port), port);
      break;
    } catch (error) {
      if (error.code !== 'EADDRINUSE' || Date.now() >= deadline) throw error;
      await delay(100);
    }
  }
}

try {
  await mkdir(path.dirname(asset), { recursive: true });
  await newFile(source, 'export {};\n');
  child = spawn('pnpm', ['dev'], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (chunk) => {
      log += chunk;
    });
  child.on('error', (error) => {
    log += error.message;
  });
  await waitFor(() => launches() === 1, 'initial dev server');
  assert.equal((await fetch(base + '/')).status, 200);
  await (await reload(() => writeFile(source, 'export {}; // source edit\n'))).body.cancel();
  const fixture = JSON.parse(await readFile(path.join(root, 'moves/quick_jabs.json'), 'utf8'));
  const name = `Dev watcher probe ${process.pid}`;
  const newMove = { ...fixture, id: `dev_watcher_probe_${process.pid}`, name, status: 'draft' };
  const updated = await reload(() => newFile(move, JSON.stringify(newMove)));
  assert((await updated.text()).includes(name), 'New move was not included in the rebuilt bundle');
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/K8sAAAAASUVORK5CYII=',
    'base64'
  );
  await (await reload(() => newFile(asset, pixel))).body.cancel();
  const retrieved = await fetch(`${base}/assets/${path.basename(asset)}`);
  assert.equal(retrieved.status, 200);
  assert.deepEqual(Buffer.from(await retrieved.arrayBuffer()), pixel);
  const now = new Date();
  await (await reload(() => utimes(path.join(root, 'scripts/build.mjs'), now, now))).body.cancel();
  assert.equal(launches(), 5, log);
  assert(!/address already in use|app crashed/.test(log), log);
  console.log(
    'Dev watcher: initial + source edit + new move + new asset + build config restart succeeded; no dist output.'
  );
} finally {
  try {
    await stop();
    await waitForReleasedPort();
    console.log('Dev watcher: graceful stop released the port.');
  } finally {
    await Promise.all(owned.map((file) => rm(file, { force: true })));
  }
}
