// Run from repository root: CHROME_BIN=... node tools/poses/idle-preview.mjs OUTPUT_DIR
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const out = process.argv[2];
if (!out) throw Error('Specify a local output directory, not a tracked asset directory.');
fs.mkdirSync(out, { recursive: true });
const { outputFiles } = await build({
  entryPoints: [path.join(import.meta.dirname, 'idle-preview.entry.ts')],
  bundle: true,
  write: false,
});
const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (!/^\/assets\/3d\/(source-quality\/[a-z0-9.-]+\.glb|draco\/draco_decoder\.js)$/.test(url)) {
    if (url === '/')
      return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8">');
    return res.writeHead(404).end();
  }
  const file = path.join(root, url.slice(1));
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': url.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const id of ['kojiro-sakamoto', 'tane-whakatau']) {
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const tired of [false, true]) {
      const data = await page.evaluate(([model, t]) => window.preview(model, t), [id, tired]);
      const prefix = path.join(out, id + (tired ? '-tired' : '-guard'));
      for (const [key, url] of Object.entries(data.pictures))
        fs.writeFileSync(prefix + '-' + key + '.png', Buffer.from(url.split(',')[1], 'base64'));
      fs.writeFileSync(prefix + '-metrics.json', JSON.stringify({ base: data.base, measure: data.measure }, null, 2));
      console.log(prefix);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
