// Generate three aligned static projections from exact Three.js geometry; no external art.
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const venue = process.argv[2] ?? 'gym';
if (!['gym', 'indie-hall'].includes(venue)) throw Error('Expected gym or indie-hall');
const root = path.resolve(import.meta.dirname, '../..');
const { outputFiles } = await build({
  entryPoints: [path.join(import.meta.dirname, 'render.entry.ts')],
  bundle: true,
  write: false,
});
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (/^\/assets\/3d\/(packs\/men\d+\.bin|draco\/draco_decoder\.js)$/.test(pathname)) {
    const file = path.join(root, pathname.slice(1));
    if (!fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, {
      'content-type': pathname.endsWith('.js') ? 'application/javascript' : 'application/octet-stream',
    });
    return fs.createReadStream(file).pipe(res);
  }
  if (pathname !== '/') return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8">');
});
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
  const pictures = await page.evaluate((v) => window.renderRing(v[0], v[1]), [venue, process.argv[3] === 'reactions']);
  const directory = path.join(root, 'assets/3d/ring');
  fs.mkdirSync(directory, { recursive: true });
  for (const [layer, url] of Object.entries(pictures)) {
    const png = Buffer.from(url.split(',')[1], 'base64');
    const hash = createHash('sha256').update(png).digest('hex').slice(0, 8);
    const output = path.join(directory, `${venue}-ring-${layer}-${hash}.${layer === 'reactions' ? 'webp' : 'png'}`);
    fs.writeFileSync(output, png);
    console.log(output);
  }
} finally {
  await browser?.close();
  server.close();
}
