import { openMenu } from './workspace.mjs';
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
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  const valid = {
    ...(await (await page.request.get(base + '/moves/top_rope_splash.json')).json()),
    id: 'local_only_splash',
    name: 'Local only splash',
  };
  const importDoc = async (value) => {
    await page.locator('#file').setInputFiles({
      name: value.id + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(value)),
    });
    await page.waitForFunction(() => document.querySelector('#file').value === '');
  };
  await importDoc({ ...valid, id: 'preset_source_splash' });
  await page.waitForFunction(() => document.querySelector('#move').value === 'preset_source_splash');
  await page.selectOption('#outcome', 'hit');
  await page.locator('#key').selectOption({ index: 0 });
  await page
    .getByRole('group', { name: 'attacker quick poses' })
    .getByRole('button', { name: 'Standing', exact: true })
    .click();
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('output')).some((o) => o.textContent === 'Draft saved')
  );
  // Seed a distinct local-only ID with just the genuinely invalid preset-produced draft,
  // rather than erase an existing version. This runs in fresh, isolated test-browser storage.
  await page.evaluate(async (id) => {
    const db = await new Promise((resolve, reject) => {
      const q = indexedDB.open('suplex-move-editor-versions', 1);
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('versions', 'readwrite'),
        table = tx.objectStore('versions');
      const q = table.index('move').openCursor('preset_source_splash', 'prev');
      q.onsuccess = () => {
        const draft = q.result.value.doc;
        if (draft.results[0].poses[0].attacker.hips.from !== 'start') throw Error('Preset not saved');
        table.add({ doc: { ...draft, id, name: 'Local only splash' }, time: Date.now() });
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, valid.id);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(
    () => document.querySelector('#status').textContent.includes('Local only splash'),
    undefined,
    { timeout: 5000 }
  );
  assert.equal(await page.locator('#move').inputValue(), valid.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  const history = page.getByLabel('Saved versions');
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length === 1);
  await page.locator('#status').evaluate((el) => (el.textContent = 'Checking Ready refusal'));
  await page.getByRole('button', { name: 'Ready', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page
    .getByRole('group', { name: 'defender quick poses' })
    .getByRole('button', { name: 'Face up', exact: true })
    .click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length >= 2);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length >= 2);
  const count = await history.locator('option').count();
  await importDoc(valid);
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('output')).some((o) => o.textContent === 'Draft saved')
  );
  await page.waitForFunction((n) => document.querySelector('[aria-label="Saved versions"]').options.length > n, count);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON', exact: true }).click(),
  ]);
  assert.deepEqual(JSON.parse(await readFile(await download.path(), 'utf8')), valid);
  const validCount = await history.locator('option').count();
  const badDuplicate = structuredClone(valid);
  badDuplicate.results[0].poses[1].id = badDuplicate.results[0].poses[0].id;
  const badReady = structuredClone(valid);
  badReady.status = 'ready';
  badReady.results[0].poses[0].attacker.hips.from = 'start';
  await page.evaluate(
    async (docs) => {
      const db = await new Promise((resolve, reject) => {
        const q = indexedDB.open('suplex-move-editor-versions', 1);
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => reject(q.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('versions', 'readwrite'),
          table = tx.objectStore('versions');
        for (const doc of docs) table.add({ doc, time: Date.now() });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    [badDuplicate, badReady, { id: valid.id, name: 'Corrupt' }]
  );
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(
    (n) => document.querySelector('[aria-label="Saved versions"]').options.length === n + 3,
    validCount,
    { timeout: 5000 }
  );
  assert.equal(await history.locator('option:disabled').count(), 3);
  assert.equal(await history.locator('option:disabled').filter({ hasText: 'unsafe' }).count(), 2);
  assert.equal(await history.locator('option:disabled').filter({ hasText: 'unreadable' }).count(), 1);
  for (const option of await history.locator('option:disabled').all()) {
    const rev = await option.getAttribute('value');
    // Even a forced selection of a disabled row must not bypass validation.
    await history.evaluate((el, id) => {
      el.value = id;
    }, rev);
    await page.locator('#status').evaluate((el) => (el.textContent = 'Checking unsafe Restore'));
    await openMenu(page, 'files');
    await page.getByRole('button', { name: 'Restore version', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#status').textContent !== 'Checking unsafe Restore');
    assert.equal(await history.locator('option').count(), validCount + 3);
  }
  const good = history.locator('option:not(:disabled)').first();
  await history.selectOption(await good.getAttribute('value'));
  await openMenu(page, 'files');
  await page.getByRole('button', { name: 'Restore version', exact: true }).click();
  await page.waitForFunction(
    (n) => document.querySelector('[aria-label="Saved versions"]').options.length > n,
    validCount + 3
  );
  assert.equal(await history.locator('option:disabled').count(), 3);
  console.log(
    'PASS unsafe latest Ready and duplicate timeline kept, older version shown, invalid Restore blocked, valid Restore works'
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS local-only invalid rule draft reopened, warns, Ready blocked, autosave/reload, valid correction exported and all history kept'
  );
} finally {
  await browser.close();
}
