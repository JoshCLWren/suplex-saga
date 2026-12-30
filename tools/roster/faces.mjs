// Writes assets/3d/faces/sheet<n>.webp from the models. Needs Chrome and the network (three.js comes from a CDN).
// node tools/roster/faces.mjs
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const pool = JSON.parse(fs.readFileSync(path.join(root, 'src/data/openPool.json'), 'utf8'));
const full = JSON.parse(fs.readFileSync(path.join(root, 'src/data/sourceQualityModels.json'), 'utf8'));
const sourceOnly = process.argv.includes('--source-only');
const sheets = [...new Set(pool.map(([, , cell]) => Math.floor(cell / 48)))].sort((a, b) => a - b);
const code = (
  await build({ entryPoints: [path.join(import.meta.dirname, 'faces.entry.ts')], bundle: true, write: false })
).outputFiles[0].text;
const loader = fs
  .readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
const page = `<!DOCTYPE html><meta charset="utf-8">${loader.join('')}<body></body>`;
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
  args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
});
const tab = await browser.newPage();
tab.on('pageerror', (e) => console.log('ERR', e.message));
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.addScriptTag({ content: code });
for (const n of sourceOnly ? [] : sheets) {
  const url = await tab.evaluate((n) => window.faceSheet(n), n);
  fs.writeFileSync(path.join(root, `assets/3d/faces/sheet${n}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('sheet', n);
}
for (const { id, portrait } of full) {
  const url = await tab.evaluate((id) => window.sourcePortrait(id), id);
  fs.writeFileSync(path.join(root, portrait), Buffer.from(url.split(',')[1], 'base64'));
  console.log('portrait', id);
}
await browser.close();
server.close();
