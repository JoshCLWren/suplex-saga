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
  const tick = page.locator('#ticks button').nth(1);
  const failNext = () =>
    page.evaluate(() => {
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function (...args) {
        if (this.name === 'versions') {
          IDBObjectStore.prototype.add = add;
          throw Error('Test write failure');
        }
        return add.apply(this, args);
      };
    });
  const hasStatus = (text) =>
    page.waitForFunction((s) => document.querySelector('#save-state').textContent.includes(s), text);
  const prevented = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  const download = async (button) => {
    const [d] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: button, exact: true }).click(),
    ]);
    return JSON.parse(await readFile(await d.path(), 'utf8'));
  };
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.selectOption('#outcome', 'hit');
  const original = await download('Export JSON');
  await failNext();
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Not saved');
  const unsaved = await download('Export JSON');
  assert.notDeepEqual(unsaved, original);
  assert.equal(await prevented(), true);
  const recoveryButton = page.getByRole('button', { name: /unsaved edit.*Recover/ });
  await recoveryButton.waitFor();
  await page.selectOption('#move', 'german_suplex');
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('German Suplex'));
  assert(await recoveryButton.isVisible());
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Draft saved');
  assert(await recoveryButton.isVisible());
  assert.equal(await prevented(), true);
  await recoveryButton.click();
  const dialog = page.getByRole('dialog', { name: 'Unsaved edit recovery' });
  assert.match(await dialog.locator('p').textContent(), /Save aborted/);
  assert.deepEqual(await download('Download recovery JSON'), unsaved);
  await dialog.getByRole('button', { name: 'Close' }).click();
  // A real browser confirmation protects the memory-only revision even after switching moves.
  const reloadDialog = page.waitForEvent('dialog', { timeout: 5000 });
  const attempting = page.evaluate(() => location.reload()).catch(() => undefined);
  const confirm = await reloadDialog;
  assert.equal(confirm.type(), 'beforeunload');
  await confirm.dismiss();
  await attempting;
  assert(await recoveryButton.isVisible());
  await recoveryButton.click();
  await dialog.getByRole('button', { name: 'Retry save', exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Saved Legacy Grapple Fixture')
  );
  assert.equal(await prevented(), false);
  assert.equal(await recoveryButton.isVisible(), false);
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Reopened local version')
  );
  assert.deepEqual(await download('Export JSON'), unsaved);
  await page.reload();
  await page.waitForSelector('.marker');
  assert.deepEqual(await download('Export JSON'), unsaved);
  console.log('PASS failed final edit survives switch, exact recovery download, real unload prompt and retry/reload.');
  // A successful write stores the failed intermediate as its own baseline, clearing the warning.
  await failNext();
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Not saved');
  const intermediate = await download('Export JSON');
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Draft saved');
  assert.equal(await recoveryButton.isVisible(), false);
  assert.equal(await prevented(), false);
  const versions = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('suplex-move-editor-versions', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const rows = await new Promise((resolve, reject) => {
      const r = db.transaction('versions').objectStore('versions').index('move').getAll('legacy_grapple_ready');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return rows.map((r) => r.doc);
  });
  assert(versions.some((doc) => JSON.stringify(doc) === JSON.stringify(intermediate)));
  // Two failures then a success: the earlier failure is not the successful baseline;
  // keep it recoverable and refuse to retry it over later work.
  await failNext();
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Not saved');
  const older = await download('Export JSON');
  await failNext();
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Not saved');
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('Draft saved');
  assert(await recoveryButton.isVisible());
  await recoveryButton.click();
  assert.equal(await dialog.getByRole('button', { name: 'Retry save', exact: true }).isDisabled(), true);
  assert.deepEqual(await download('Download recovery JSON'), older);
  const discard = dialog.getByRole('button', { name: 'Discard unsaved edit' });
  const answer = (accept) => page.waitForEvent('dialog').then((d) => (accept ? d.accept() : d.dismiss()));
  await Promise.all([discard.click(), answer(false)]);
  assert(await recoveryButton.isVisible());
  assert.equal(await prevented(), true);
  await Promise.all([discard.click(), answer(true)]);
  assert.equal(await recoveryButton.isVisible(), false);
  assert.equal(await prevented(), false);
  console.log(
    'PASS recovered intermediate baseline clears warning; older uncovered edit preserved despite newer success; export and deliberate discard.'
  );
  // Failure to refresh history after the durable write must not misreport an unsaved edit.
  await page.evaluate(() => {
    const index = IDBObjectStore.prototype.index;
    IDBObjectStore.prototype.index = function (...args) {
      if (this.name === 'versions' && this.transaction.mode === 'readonly') {
        IDBObjectStore.prototype.index = index;
        throw Error('Test history list failure');
      }
      return index.apply(this, args);
    };
  });
  await tick.focus();
  await page.keyboard.press('ArrowRight');
  await hasStatus('history unavailable');
  assert.equal(await recoveryButton.isVisible(), false);
  assert.equal(await prevented(), false);
  const durable = await download('Export JSON');
  await page.reload();
  await page.waitForSelector('.marker');
  assert.deepEqual(await download('Export JSON'), durable);
  console.log('PASS history refresh failure after durable write is not a failed save.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
