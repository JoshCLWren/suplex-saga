import { routeLegacyGrappleFixture } from './legacy-grapple-fixture.mjs';
import { openMenu } from './workspace.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir, readdir } from 'node:fs/promises';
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
  const root = process.env.SUPLEX_READY_INBOX;
  assert(root, 'Set SUPLEX_READY_INBOX to a fresh empty temporary directory on both the server and test.');
  assert.deepEqual(await readdir(root), [], 'Use an empty TEST inbox only, never the owner release inbox.');
  await routeLegacyGrappleFixture(page);
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const handoff = page.locator('#ready-handoff');
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
    return JSON.parse(await readFile(await file.path(), 'utf8'));
  };
  const expectNotice = (text) =>
    page.waitForFunction((t) => document.querySelector('#ready-handoff')?.textContent.includes(t), text);
  await page.selectOption('#move', 'legacy_grapple_ready');
  await button('Ready').click();
  await expectNotice('Queued Ready legacy_grapple_ready');
  const [first] = await readdir(root);
  const data = await readFile(join(root, first), 'utf8');
  const ready = await download();
  assert.equal(ready.status, 'ready');
  assert.deepEqual(JSON.parse(data), ready);
  assert.equal(await handoff.getAttribute('title'), 'Local release handoff: ' + first.slice(0, -5));

  await button('Ready').click();
  await expectNotice('Already queued Ready legacy_grapple_ready');
  assert.deepEqual(await readdir(root), [first]);
  await button('Undo').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.equal((await download()).status, 'draft');
  assert.equal(await readFile(join(root, first), 'utf8'), data);

  await openMenu(page, 'pose');
  await page.selectOption('#turn-channel', 'head.turn');
  await page.fill('#turn-degrees', '23');
  await button('Apply turn').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  // Simulate one actual IndexedDB failure, then restore it. A failed save must not queue a Ready snapshot.
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'versions') {
        IDBObjectStore.prototype.add = add;
        throw new Error('Test write failure');
      }
      return add.apply(this, args);
    };
  });
  await button('Ready').click();
  await expectNotice('Not queued: save failed');
  assert.deepEqual(await readdir(root), [first]);
  await button('Ready').click();
  await expectNotice('Queued Ready legacy_grapple_ready');
  const files = await readdir(root);
  assert.equal(files.length, 2);
  const second = files.find((f) => f !== first);
  assert(second);
  assert.equal(await readFile(join(root, first), 'utf8'), data);
  assert.deepEqual(JSON.parse(await readFile(join(root, second), 'utf8')), await download());
  assert.notEqual(await readFile(join(root, second), 'utf8'), data);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Reopened local'));
  assert.deepEqual(JSON.parse(await readFile(join(root, second), 'utf8')), await download());
  // Hold a real handoff while switching documents through the New move record path.
  await openMenu(page, 'pose');
  await page.selectOption('#turn-channel', 'head.turn');
  await page.fill('#turn-degrees', '17');
  await button('Apply turn').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  let release, observed;
  const gate = new Promise((resolve) => (release = resolve));
  const intercepted = new Promise((resolve) => (observed = resolve));
  await page.route('**/ready-moves/queue', async (route) => {
    observed(route.request().postDataJSON());
    await gate;
    await route.continue();
  });
  await button('Ready').click();
  const clicked = await intercepted;
  assert.equal(clicked.id, 'legacy_grapple_ready');
  await button('New move').click();
  const dialog = page.getByRole('dialog', { name: 'New move studio' });
  await dialog.getByLabel('New move ID').fill('race_new_move');
  await dialog.getByLabel('Display name').fill('Race test move');
  await dialog.getByLabel('Source move').selectOption('legacy_grapple_ready');
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.querySelector('#move').value === 'race_new_move');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  await expectNotice('Current draft not queued');
  const status = await handoff.textContent();
  const response = page.waitForResponse((res) => res.url().endsWith('/ready-moves/queue'));
  release();
  const queued = await response;
  assert(queued.ok());
  const receipt = await queued.json();
  assert.equal(receipt.id, 'legacy_grapple_ready');
  assert.deepEqual(JSON.parse(await readFile(join(root, receipt.receipt + '.json'), 'utf8')), clicked);
  // The original request completes, but its stale receipt must never overwrite the new draft notice.
  await page.waitForTimeout(200);
  assert.equal(await handoff.textContent(), status);
  assert.equal((await download()).id, 'race_new_move');
  console.log('PASS delayed Ready completion preserves the new draft status and queues the original exact document');
  assert.deepEqual(errors, []);
  console.log(
    'PASS real local queue: exact Ready export, idempotence, undo retention, failed-save refusal, retry and persisted Ready reload'
  );
} finally {
  await browser.close();
}
