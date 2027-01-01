// Pictures of moves, frame by frame: node tools/playtest/film.mjs snap_suplex ddt_spike
// Red is the attacker, blue the opponent. No build needed. Writes shots/film_<id>.png.
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const built = await esbuild.build({
  entryPoints: [path.join(import.meta.dirname, 'film-entry.ts')],
  bundle: true,
  write: false,
  charset: 'utf8',
  logLevel: 'error',
});
const script = built.outputFiles[0].text;
const types = { '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://x').pathname;
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<script src="/film.js"></script>');
  if (url === '/film.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
  fs.readFile(path.join(root, url), (e, b) =>
    e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': types[path.extname(url)] }).end(b)
  );
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const ids = process.argv.slice(2);
await page.evaluate((i) => window.film(i), ids);
for (const id of ids) {
  await page.locator(`[id="${id}"]`).screenshot({ path: path.join(out, `film_${id}.png`) });
  console.log(`shots/film_${id}.png`);
}
await browser.close();
server.close();
