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
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await context.route('https://cdn.jsdelivr.net/**', async (route) => {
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

  const queued = [];
  await context.route('**/ready-moves/queue', async (route) => {
    queued.push(route.request().postDataJSON());
    await route.fulfill({ json: { id: queued.at(-1).id, receipt: 'a'.repeat(64), created: true }, status: 201 });
  });
  const url = (process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor';
  await routeLegacyGrappleFixture(context);
  async function open() {
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForSelector('.marker');
    await page.waitForFunction(() => document.querySelector('#move').value === 'legacy_grapple_ready');
    return page;
  }
  const status = (page, word) =>
    page.waitForFunction((s) => document.querySelector('#save-state').textContent.includes(s), word);
  async function nudge(page, key) {
    await page.locator('#ticks button').nth(1).focus();
    await page.keyboard.press(key);
  }
  async function versions(page) {
    return page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('suplex-move-editor-versions', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const rows = await new Promise((resolve, reject) => {
        const request = db.transaction('versions').objectStore('versions').index('move').getAll('legacy_grapple_ready');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return rows.map((r) => r.doc);
    });
  }

  const a = await open(),
    b = await open(),
    direct = await open();
  await nudge(a, 'ArrowRight');
  await status(a, 'Draft saved');
  await direct.getByRole('button', { name: 'Ready', exact: true }).click();
  await direct.waitForFunction(() =>
    document.querySelector('#ready-handoff').textContent.includes('Not queued: Error: Another tab')
  );
  const [directExport] = await Promise.all([
    direct.waitForEvent('download'),
    direct.getByRole('button', { name: 'Export JSON', exact: true }).click(),
  ]);
  assert.equal(JSON.parse(await readFile(await directExport.path(), 'utf8')).status, 'draft');
  assert.equal(queued.length, 0);
  assert.equal((await versions(a)).length, 2);
  await nudge(b, 'ArrowLeft');
  await status(b, 'Another tab changed this move');
  let rows = await versions(a);
  assert.deepEqual(
    rows.map((m) => m.results[0].poses[1].seconds),
    [0.35, 0.36]
  );
  const recover = b.getByRole('button', { name: /unsaved edit.*Recover/ });
  await recover.click();
  const dialog = b.getByRole('dialog', { name: 'Unsaved edit recovery' });
  assert.equal(await dialog.getByRole('button', { name: 'Retry save', exact: true }).isDisabled(), true);
  const [backup] = await Promise.all([
    b.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download recovery JSON' }).click(),
  ]);
  assert.equal(JSON.parse(await readFile(await backup.path(), 'utf8')).results[0].poses[1].seconds, 0.34);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await b.getByRole('button', { name: 'Ready', exact: true }).click();
  await b.waitForFunction(() => document.querySelector('#ready-handoff').textContent.includes('Not queued'));
  assert.equal(queued.length, 0);
  console.log(
    'PASS stale save refused atomically; latest history untouched, recovery backup exact, stale Ready blocked.'
  );
  // Reopen explicitly, then reapply a deliberate edit against the latest baseline.
  await b.selectOption('#move', 'german_suplex');
  await b.waitForFunction(() => document.querySelector('#status').textContent.includes('German Suplex'));
  await b.selectOption('#move', 'legacy_grapple_ready');
  await status(b, 'Reopened local version');
  await nudge(b, 'ArrowRight');
  await status(b, 'Draft saved');
  rows = await versions(b);
  assert.deepEqual(
    rows.map((m) => m.results[0].poses[1].seconds),
    [0.35, 0.36, 0.37]
  );
  await b.getByRole('button', { name: 'Ready', exact: true }).click();
  await status(b, 'Queued Ready');
  assert.equal(queued.length, 1);
  assert.equal(queued[0].results[0].poses[1].seconds, 0.37);
  // A previously saved Ready must not be queued again from an outdated tab.
  const c = await open();
  await status(c, 'Reopened local version');
  await nudge(c, 'ArrowRight');
  await status(c, 'Draft saved');
  const count = (await versions(c)).length;
  await b.getByRole('button', { name: 'Ready', exact: true }).click();
  await b.waitForFunction(() =>
    document.querySelector('#ready-handoff').textContent.includes('Not queued: Error: Another tab')
  );
  assert.equal(queued.length, 1);
  assert.equal((await versions(c)).length, count);
  assert.equal((await versions(c)).at(-1).results[0].poses[1].seconds, 0.38);
  console.log('PASS reopened fresh tab saves; stale cached Ready refuses new handoff.');
  // Different moves do not share a revision lock. Two same-ID concurrent changes are serialized by IndexedDB.
  await a.selectOption('#move', 'german_suplex');
  await a.waitForFunction(() => document.querySelector('#status').textContent.includes('German Suplex'));
  await nudge(a, 'ArrowRight');
  await status(a, 'Draft saved');
  await nudge(c, 'ArrowRight');
  await status(c, 'Draft saved');
  const d = await open();
  await status(d, 'Reopened local version');
  await Promise.all([nudge(c, 'ArrowRight'), nudge(d, 'ArrowLeft')]);
  await Promise.all([
    c.waitForFunction(() => /Draft saved|Another tab changed/.test(document.querySelector('#save-state').textContent)),
    d.waitForFunction(() => /Draft saved|Another tab changed/.test(document.querySelector('#save-state').textContent)),
  ]);
  const last = (await versions(c)).at(-1).results[0].poses[1].seconds;
  const statuses = await Promise.all([c.locator('#save-state').textContent(), d.locator('#save-state').textContent()]);
  assert.equal(statuses.filter((s) => s.includes('Another tab changed')).length, 1);
  assert.ok(last === 0.4 || last === 0.38);
  console.log('PASS independent move histories and simultaneous same-ID writers; exactly one succeeds.');

  const damagedObserver = await open();
  await status(damagedObserver, 'Reopened local version');
  await a.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('suplex-move-editor-versions', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('versions', 'readwrite');
      tx.objectStore('versions').add({ time: Date.now(), doc: { id: 'legacy_grapple_ready', damaged: true } });
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  const rawCount = (await versions(a)).length;
  await nudge(damagedObserver, 'ArrowRight');
  await status(damagedObserver, 'Another tab changed');
  assert.equal((await versions(a)).length, rawCount);
  await damagedObserver.selectOption('#move', 'german_suplex');
  await damagedObserver.waitForFunction(() => document.querySelector('#status').textContent.includes('German Suplex'));
  await damagedObserver.selectOption('#move', 'legacy_grapple_ready');
  await status(damagedObserver, 'unreadable saved version');
  await nudge(damagedObserver, 'ArrowRight');
  await status(damagedObserver, 'Draft saved');
  const repairedRows = await versions(a);
  assert.ok(repairedRows.some((r) => r.damaged === true));
  assert.equal(repairedRows.length, rawCount + 1);
  console.log(
    'PASS even a changed unreadable raw head blocks stale writes; explicit reopen preserves damaged row and resumes saving.'
  );
} finally {
  await browser.close();
}
