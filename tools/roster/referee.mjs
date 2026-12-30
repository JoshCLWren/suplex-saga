// Rebuild the in-ring official's lossless projected native 3D gesture atlas; do not edit the source GLB.
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '../..');
const { outputFiles } = await build({
  entryPoints: [path.join(import.meta.dirname, 'referee.entry.ts')],
  bundle: true,
  write: false,
});
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://local').pathname;
  if (pathname === '/')
    return res.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><meta charset="utf-8">');
  if (!pathname.startsWith('/assets/3d/source-quality/') && !pathname.startsWith('/assets/3d/draco/'))
    return res.writeHead(404).end();
  fs.readFile(path.join(root, pathname), (error, bytes) =>
    error ? res.writeHead(404).end() : res.writeHead(200).end(bytes)
  );
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
let browser;
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const tab = await browser.newPage();
  tab.on('console', (msg) => {
    if (msg.text().startsWith('count pose')) console.log(msg.text());
  });
  tab.on('pageerror', (err) => console.error(err));
  await tab.goto('http://127.0.0.1:' + server.address().port);
  await tab.addScriptTag({ content: outputFiles[0].text });
  const image = await tab.evaluate(() => window.refereeSheet());
  const bytes = Buffer.from(image.split(',')[1], 'base64');
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  const model = fs
    .readdirSync(path.join(root, 'assets/3d/source-quality'))
    .find((name) => /^darius-mistry\.[0-9a-f]{8}\.glb$/.test(name));
  if (!model) throw Error('Missing Darius source model');
  const target = path.join(root, 'assets/3d/source-quality', model.replace('.glb', '.referee-' + hash + '.png'));
  fs.writeFileSync(target, bytes);
  console.log('referee sheet', target, '(update manifest only after inspecting all poses)');
} finally {
  await browser?.close();
  server.close();
}
