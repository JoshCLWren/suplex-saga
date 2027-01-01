import { routeLegacyGrappleFixture } from './legacy-grapple-fixture.mjs';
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
  const count = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('suplex-move-editor-versions', 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const n = await new Promise((resolve, reject) => {
        const req = db.transaction('versions').objectStore('versions').index('move').count('legacy_grapple_ready');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return n;
    });
  const tick = page.locator('#ticks button').nth(1);
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.selectOption('#outcome', 'hit');
  await tick.focus();
  await page.keyboard.down('ArrowRight');
  assert(await tick.evaluate((el) => document.activeElement === el), 'keyboard focus remains on the edited marker');
  for (let i = 0; i < 10; i++) await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.equal(await count(), 2); // original baseline plus one deliberate retime
  const seconds = () => page.locator('#key').locator('option:checked').textContent();
  const afterHold = await seconds();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.equal(await count(), 3);
  assert.notEqual(await seconds(), afterHold);
  await page.locator('#undo').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.equal(await seconds(), afterHold);
  assert.equal(await count(), 4); // Undo is also a retained deliberate version.
  console.log('PASS one held press + ten repeats = one new revision, separate press and undo retained');
  // Queue a transaction behind a deliberately held readwrite lock. A real save must wait.
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('suplex-move-editor-versions', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction('versions', 'readwrite'),
      table = tx.objectStore('versions');
    window.__releaseRetimeTest = false;
    await new Promise((resolve) => {
      const keepAlive = () => {
        const req = table.get(1);
        req.onsuccess = () => {
          resolve();
          if (!window.__releaseRetimeTest) keepAlive();
        };
      };
      keepAlive();
    });
    tx.oncomplete = () => db.close();
  });
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const prevented = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  assert.match(await page.locator('#save-state').textContent(), /Saving/);
  assert.equal(await prevented(), true);
  // Chromium's real reload prompts while the actual queued IndexedDB writes are blocked.
  console.log('Pending unload listener prevents dispatch; attempting real reload');
  const dialog = page.waitForEvent('dialog', { timeout: 5000 });
  const reload = page.evaluate(() => location.reload()).catch(() => undefined);
  const confirmation = await dialog;
  assert.equal(confirmation.type(), 'beforeunload');
  await confirmation.dismiss();
  await reload;
  console.log('Beforeunload dialog dismissed');
  await page.evaluate(() => (window.__releaseRetimeTest = true));
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.equal(await count(), 6);
  assert.equal(await prevented(), false);
  const final = await seconds();
  await page.reload();
  await page.waitForSelector('.marker');
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Reopened local version')
  );
  await page.locator('#key').selectOption({ index: 1 });
  assert.equal(await seconds(), final);
  assert.equal(await count(), 6);
  assert.equal(await prevented(), false);
  await page.selectOption('#move', 'german_suplex');
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('German Suplex'));
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Reopened local version')
  );
  await page.locator('#key').selectOption({ index: 1 });
  assert.equal(await seconds(), final);
  assert.equal(await count(), 6);
  console.log(
    'PASS actual beforeunload prompt while queued writes pending; both revisions saved, reload and switching preserve identity; settled reload has no prompt'
  );
  await page.selectOption('#move', 'quick_jabs');
  await page.waitForFunction(() => document.querySelector('#key').options.length > 3);
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const slider = page.locator('#timeline');
    const scrub = (time) =>
      slider.evaluate((el, t) => {
        el.value = String(t);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, time);
    await scrub(0.2);
    assert.equal(await page.locator('#key').inputValue(), 'impact');
    await scrub(0.197);
    assert.equal(await page.locator('#key').inputValue(), 'impact');
    await scrub(0.168);
    assert.equal(await page.locator('#key').inputValue(), 'jab_start');
    await scrub(0.05);
    assert.equal(await page.locator('#key').inputValue(), 'start'); // equidistant tie keeps earlier key
    console.log('PASS dense timeline exact and nearby nearest key', width, height);
  }
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Reopened local version')
  );
  await page.locator('#timeline').evaluate((el) => {
    el.value = '0.15'; // well outside the 80 ms snap threshold
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.equal(Number(await page.locator('#timeline').inputValue()), 0.15);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
