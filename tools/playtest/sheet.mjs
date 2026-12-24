// Seven frames a move, eight moves a picture: node tools/playtest/sheet.mjs <prefix> [move_id...]
// With no ids it covers every move. Writes shots/<prefix>_<n>.png.
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const built = await esbuild.build({ entryPoints: [path.join(import.meta.dirname, 'sheet-entry.ts')], bundle: true, write: false, charset: 'utf8', logLevel: 'error' });
const script = built.outputFiles[0].text;
const types = { '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://x').pathname;
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<script src="/sheet.js"></script>');
  if (url === '/sheet.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
  fs.readFile(path.join(root, url), (e, b) => (e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': types[path.extname(url)] }).end(b)));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const [prefix = 'sheet', ...wanted] = process.argv.slice(2);
const all = wanted.length ? wanted : await page.evaluate(() => window.ids());
for (let n = 0; n * 8 < all.length; n++) {
  await page.evaluate((i) => {
    document.getElementById('sheet')?.remove();
    return window.sheet(i);
  }, all.slice(n * 8, n * 8 + 8));
  await page.locator('#sheet').screenshot({ path: path.join(out, `${prefix}_${n}.png`) });
}
console.log(`${Math.ceil(all.length / 8)} pictures, ${all.length} moves`);
await browser.close();
server.close();
