import { routeLegacyGrappleFixture, legacyGrappleFixture } from './legacy-grapple-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const folder = process.argv[2];
assert(folder, 'Provide output folder, e.g. /tmp/editor-acceptance');
await mkdir(folder, { recursive: true });
const api = 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
const threeFolder = dirname(require.resolve('three'));
const loader = await readFile(new URL('./reference-loader.mjs', import.meta.url), 'utf8');
const module = await readFile(join(threeFolder, 'three.module.js'), 'utf8');
const clone = (await readFile(join(threeFolder, '../examples/jsm/utils/SkeletonUtils.js'), 'utf8')).replace(
  /from ['"]three['"]/g,
  "from '" + api + "'"
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    const url = route.request().url();
    const body = url.includes('GLTFLoader')
      ? loader
      : url.includes('DRACOLoader')
        ? 'export class DRACOLoader {setDecoderPath(){return this;}setDecoderConfig(){return this;}}'
        : url.includes('SkeletonUtils')
          ? clone
          : module;
    await route.fulfill({
      body,
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await routeLegacyGrappleFixture(page);
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const latest = async () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const q = indexedDB.open('suplex-move-editor-versions', 1);
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => reject(q.error);
      });
      return new Promise((resolve, reject) => {
        const q = db
          .transaction('versions')
          .objectStore('versions')
          .index('move')
          .openCursor('legacy_grapple_ready', 'prev');
        q.onsuccess = () => {
          db.close();
          resolve(q.result?.value.doc);
        };
        q.onerror = () => reject(q.error);
      });
    });
  const original = await legacyGrappleFixture();
  const attacker = page.getByRole('group', { name: 'attacker quick poses' });
  const defender = page.getByRole('group', { name: 'defender quick poses' });
  const saved = async () =>
    page.waitForFunction(() =>
      Array.from(document.querySelectorAll('output')).some((el) => el.textContent === 'Draft saved')
    );
  await attacker.getByRole('button', { name: 'Face up', exact: true }).click();
  await saved();
  let doc = await latest();
  assert.equal(doc.results[0].poses[0].attacker.pitch, 270);
  assert.deepEqual(doc.results[0].poses[0].defender, original.results[0].poses[0].defender);
  await defender.getByRole('button', { name: 'Face down', exact: true }).click();
  await saved();
  doc = await latest();
  assert.equal(doc.results[0].poses[0].defender.pitch, 90);
  await defender.getByRole('button', { name: 'Standing', exact: true }).click();
  await saved();
  doc = await latest();
  assert.equal(doc.results[0].poses[0].defender.pitch, 0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await saved();
  doc = await latest();
  assert.equal(doc.results[0].poses[0].defender.pitch, 90);
  // At an intermediate scrub moment, create one key and exactly one undo step.
  const t = (doc.results[0].poses[0].seconds + doc.results[0].poses[1].seconds) / 2;
  await page.locator('#timeline').evaluate((el, t) => {
    el.value = String(t);
    el.dispatchEvent(new Event('input'));
  }, t);
  const count = doc.results[0].poses.length;
  await attacker.getByRole('button', { name: 'Standing', exact: true }).click();
  await saved();
  doc = await latest();
  assert.equal(doc.results[0].poses.length, count + 1);
  assert.equal(doc.results[0].poses.find((p) => Math.abs(p.seconds - t) < 0.002).attacker.pitch, 0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await saved();
  doc = await latest();
  assert.equal(doc.results[0].poses.length, count);
  assert.deepEqual(errors, []);
  console.log('PASS six quick pose buttons, actor independence, intermediate key, save and undo');
} finally {
  await browser.close();
}
