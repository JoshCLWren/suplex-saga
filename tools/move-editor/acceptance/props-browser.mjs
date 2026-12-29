import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
const require = createRequire(import.meta.url);
const three = dirname(require.resolve('three'));
const bundle = (await build({ entryPoints: [join(import.meta.dirname, 'props-entry.ts')], bundle: true, write: false }))
  .outputFiles[0].text;
const loader = (await readFile(join(import.meta.dirname, 'reference-loader.mjs'), 'utf8')).replace(
  'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm',
  '/three.js'
);
const clone = (await readFile(join(three, '../examples/jsm/utils/SkeletonUtils.js'), 'utf8')).replace(
  /from ['"]three['"]/g,
  "from '/three.js'"
);
const module = await readFile(join(three, 'three.module.js'), 'utf8');
const html =
  '<div id="result"></div><script type="module">import * as THREE from "/three.js";import {GLTFLoader} from "/loader.js";import * as SkeletonUtils from "/clone.js";Object.assign(window,{THREE,GLTFLoader,SkeletonUtils});await import("/entry.js")</script>';
const server = createServer((req, res) => {
  const js = { '/entry.js': bundle, '/three.js': module, '/loader.js': loader, '/clone.js': clone }[req.url];
  if (js) {
    res.writeHead(200, { 'content-type': 'text/javascript' });
    res.end(js);
  } else if (req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(html);
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.waitForFunction(() => document.getElementById('result').textContent.length > 0);
  const raw = await page.locator('#result').textContent();
  console.log(raw);
  const rows = JSON.parse(raw);
  for (const row of rows) {
    assert.equal(row.before, 0);
    assert.equal(row.after, 0);
    assert(row.first > 0 && row.mid > 0 && row.last > 0 && row.rewind > 0, 'missing prop: ' + JSON.stringify(row));
  }
  console.log('PASS actual pairScene prop pixels on hit, miss and block; span and rewind');
} finally {
  await browser.close();
  server.close();
}
