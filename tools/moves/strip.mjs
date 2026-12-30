// pnpm move:strip <move id> [hit|miss|blocked] [attacker] [defender] [attackerSize] [defenderSize]   Writes a row of pictures of the move.
// Real roster PNG needs Chrome, private model packs and the CDN. --reference writes offline capsule SVGs.
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const scaled = args.includes('--scaled-reference');
if (args.includes('--reference') || scaled) {
  try {
    const bundle = path.join(root, 'node_modules/.cache/move-strip-reference.mjs');
    await build({
      entryPoints: [path.join(import.meta.dirname, 'stripReference.entry.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      external: ['three'],
      outfile: bundle,
    });
    const { writeReferenceStrips } = await import(pathToFileURL(bundle).href);
    writeReferenceStrips(
      root,
      args.filter((arg) => arg !== '--reference' && arg !== '--scaled-reference'),
      scaled
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
} else {
  const [id, outcome = 'hit', attacker, defender, attackerSize, defenderSize] = process.argv.slice(2);
  if (!id) throw new Error('usage: pnpm move:strip <move id> [outcome] [attacker] [defender]');
  const move = JSON.parse(fs.readFileSync(path.join(root, 'moves', `${id}.json`), 'utf8'));
  const pool = JSON.parse(fs.readFileSync(path.join(root, 'src/data/openPool.json'), 'utf8'));
  const code = (
    await build({ entryPoints: [path.join(import.meta.dirname, 'strip.entry.ts')], bundle: true, write: false })
  ).outputFiles[0].text;
  const loader = fs
    .readFileSync(path.join(root, 'index.html'), 'utf8')
    .match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
  const page = `<!DOCTYPE html><meta charset="utf-8">${loader.join('')}<body></body>`;
  const server = http.createServer((q, r) => {
    const url = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
    fs.readFile(path.join(root, path.normalize(url)), (error, body) => {
      if (error) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }).end(
        body
      );
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  });
  try {
    const tab = await browser.newPage();
    tab.on('pageerror', (e) => console.log('ERR', e.message));
    await tab.goto(`http://127.0.0.1:${server.address().port}/`);
    await tab.addScriptTag({ content: code });
    const url = await tab.evaluate((r) => window.strip(r), {
      move,
      outcome,
      attacker: attacker ?? pool[1][0],
      defender: defender ?? pool[5][0],
      count: 12,
      attackerSize,
      defenderSize,
    });
    const out = path.join(root, 'node_modules/.cache', `${id}-${outcome}.png`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    console.log(out);
  } finally {
    await browser.close();
    server.close();
  }
}
