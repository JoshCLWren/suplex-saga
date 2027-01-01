// Writes assets/3d/faces/sheet<n>.webp from the models. Needs Chrome and the network (three.js comes from a CDN).
// node tools/roster/faces.mjs
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import http from 'http';
import fs from 'fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const pool = JSON.parse(fs.readFileSync(path.join(root, 'src/data/openPool.json'), 'utf8'));
const allFull = JSON.parse(fs.readFileSync(path.join(root, 'src/data/sourceQualityModels.json'), 'utf8'));
const sourceOnly = process.argv.includes('--source-only');
const gymOnly = process.argv.includes('--gym-only');
const neutralOnly = process.argv.includes('--neutral-only');
const riseOnly = process.argv.includes('--rise-only');
const idleOnly = process.argv.includes('--idle-only');
if ((riseOnly || idleOnly) && [riseOnly, idleOnly, sourceOnly, gymOnly, neutralOnly].filter(Boolean).length > 1)
  throw Error('Choose --rise-only or --idle-only separately.');
const selected = process.argv.filter((arg) => arg.startsWith('--model=')).map((arg) => arg.slice(8));
if (selected.length && !sourceOnly && !gymOnly && !neutralOnly && !riseOnly && !idleOnly)
  throw Error('Choose a source, gym, neutral, rise or idle render with --model');
for (const id of selected)
  if (!allFull.some((entry) => entry.id === id)) throw Error('Unknown source-quality model: ' + id);
const full = selected.length ? allFull.filter((entry) => selected.includes(entry.id)) : allFull;
const sheets = [...new Set(pool.map(([, , cell]) => Math.floor(cell / 48)))].sort((a, b) => a - b);
const code = (
  await build({ entryPoints: [path.join(import.meta.dirname, 'faces.entry.ts')], bundle: true, write: false })
).outputFiles[0].text;
const loader = fs
  .readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
const page = `<!DOCTYPE html><meta charset="utf-8">${loader?.join('') ?? ''}<body></body>`;
const server = http.createServer((q, r) => {
  const url = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
  fs.readFile(path.join(root, url), (error, body) => {
    if (error) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }).end(
      body
    );
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
  args: [
    '--use-gl=angle',
    `--use-angle=${process.env.CHROME_ANGLE ?? 'gl'}`,
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
  ],
});
const tab = await browser.newPage();
tab.on('pageerror', (e) => console.log('ERR', e.message));
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.addScriptTag({ content: code });
for (const n of sourceOnly || gymOnly || neutralOnly || riseOnly || idleOnly ? [] : sheets) {
  const url = await tab.evaluate((n) => window.faceSheet(n), n);
  fs.writeFileSync(path.join(root, `assets/3d/faces/sheet${n}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('sheet', n);
}
for (const { id, portrait } of gymOnly || riseOnly || idleOnly ? [] : full) {
  const url = await tab.evaluate((id) => window.sourcePortrait(id), id);
  fs.writeFileSync(path.join(root, portrait), Buffer.from(url.split(',')[1], 'base64'));
  console.log('portrait', id);
}
if (gymOnly || neutralOnly || riseOnly || idleOnly) {
  const mode = idleOnly ? 'idle' : riseOnly ? 'rise' : neutralOnly ? 'neutral' : 'all';
  const bounds = idleOnly
    ? await tab.evaluate(() => window.sourceGymIdleBounds())
    : riseOnly
      ? await tab.evaluate(() => window.sourceGymRiseBounds())
      : [];
  for (const { id, model, gymSheet } of full) {
    const url = await tab.evaluate(([id, mode]) => window.sourceGymSheet(id, mode), [id, mode]);
    const rendered = Buffer.from(url.split(',')[1], 'base64');
    // Canvas premultiplication can round a few old translucent edge pixels. For a
    // cell-only repair, preserve every original RGBA sample outside its cells.
    const bytes =
      riseOnly || idleOnly
        ? execFileSync(
            'python3',
            [path.join(import.meta.dirname, 'patch_gym_cell.py'), path.join(root, gymSheet), ...bounds.map(String)],
            {
              input: rendered,
              maxBuffer: 16 * 1024 * 1024,
            }
          )
        : rendered;
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
    const target = model.replace('.glb', '.gym-' + hash + '.png');
    fs.writeFileSync(path.join(root, target), bytes);
    console.log('gym sheet', id, target, '(update manifest if the content changed)');
  }
}
await browser.close();
server.close();
