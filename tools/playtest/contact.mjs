// Lists frames where men fail to touch, float or sink: node tools/playtest/contact.mjs [move_id...]
// Sizes are in body heights. Jumps and throws can show up as floating; look at the filmstrip.
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const built = await esbuild.build({ entryPoints: [path.join(import.meta.dirname, 'contact-entry.ts')], bundle: true, write: false, charset: 'utf8', logLevel: 'error' });
const script = built.outputFiles[0].text;
const types = { '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://x').pathname;
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<script src="/contact.js"></script>');
  if (url === '/contact.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
  fs.readFile(path.join(root, url), (e, b) => (e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': types[path.extname(url)] }).end(b)));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const lines = await page.evaluate((i) => window.audit(i), process.argv.slice(2));
console.log(lines.join('\n'));
console.log(`${lines.length} moves with faults`);
await browser.close();
server.close();
