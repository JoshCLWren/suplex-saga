// Generate three aligned static projections from exact Three.js geometry; no external art.
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '../..');
const { outputFiles } = await build({
  entryPoints: [path.join(import.meta.dirname, 'render.entry.ts')],
  bundle: true,
  write: false,
});
const server = http.createServer((_, res) =>
  res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8">')
);
await new Promise((done) => server.listen(0, '127.0.0.1', done));
let browser;
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.error(err));
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.addScriptTag({ content: outputFiles[0].text });
  const pictures = await page.evaluate(() => window.renderRing());
  const directory = path.join(root, 'assets/3d/ring');
  fs.mkdirSync(directory, { recursive: true });
  for (const [layer, url] of Object.entries(pictures)) {
    const png = Buffer.from(url.split(',')[1], 'base64');
    const hash = createHash('sha256').update(png).digest('hex').slice(0, 8);
    const output = path.join(directory, `gym-ring-${layer}-${hash}.png`);
    fs.writeFileSync(output, png);
    console.log(output);
  }
} finally {
  await browser?.close();
  server.close();
}
