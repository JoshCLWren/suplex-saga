// The typed move strip is independent of the game HTML and retired clip library.
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

export async function writeRealStrip(root, args) {
  const [id, outcome = 'hit', attacker, defender, attackerSize, defenderSize] = args;
  if (!id) throw new Error('usage: pnpm move:strip <move id> [outcome] [attacker] [defender]');
  const move = JSON.parse(fs.readFileSync(path.join(root, 'moves', `${id}.json`), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/data/sourceQualityModels.json'), 'utf8'));
  const starters = manifest.filter((model) => model.gymRole === 'starter');
  const attackerId = attacker ?? starters[0]?.id;
  const defenderId = defender ?? starters[1]?.id;
  if (!attackerId || !defenderId) throw new Error('Choose two model IDs; no source-quality starters found.');
  const code = (
    await build({ entryPoints: [path.join(import.meta.dirname, 'strip.entry.ts')], bundle: true, write: false })
  ).outputFiles[0].text;
  // The entry bundles the exact same pinned Three/GLTF/DRACO loader as the game.
  const page = '<!doctype html><meta charset="utf-8"><body></body>';
  const server = http.createServer((q, r) => {
    let decoded;
    try {
      decoded = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    } catch {
      return r.writeHead(400).end();
    }
    if (decoded.includes('\\') || decoded.includes('\0')) return r.writeHead(400).end();
    const url = path.posix.normalize(decoded);
    if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
    if (!url.startsWith('/assets/3d/')) return r.writeHead(404).end();
    fs.readFile(path.join(root, url), (error, body) => {
      if (error) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }).end(
        body
      );
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
      args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
    const tab = await browser.newPage();
    tab.on('pageerror', (e) => console.log('ERR', e.message));
    await tab.goto(`http://127.0.0.1:${server.address().port}/`);
    await tab.addScriptTag({ content: code });
    const url = await tab.evaluate((r) => window.strip(r), {
      move,
      outcome,
      attacker: attackerId,
      defender: defenderId,
      count: 12,
      attackerSize,
      defenderSize,
    });
    const out = path.join(root, 'node_modules/.cache', `${id}-${outcome}.png`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    return out;
  } finally {
    try {
      await browser?.close();
    } finally {
      server.close();
    }
  }
}
