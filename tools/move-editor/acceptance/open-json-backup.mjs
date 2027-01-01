import { routeLegacyGrappleFixture, legacyGrappleFixture } from './legacy-grapple-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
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
  await page.addInitScript(() => {
    const text = File.prototype.text;
    window.delayedFiles = new Map();
    File.prototype.text = function () {
      const content = text.call(this);
      if (!this.name.startsWith('slow_')) return content;
      return new Promise((resolve, reject) => {
        window.delayedFiles.set(this.name, () => content.then(resolve, reject));
      });
    };
  });
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  await routeLegacyGrappleFixture(page);
  await page.goto(base + '/file-editor');
  await page.waitForSelector('.marker');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const status = (text) =>
    page.waitForFunction((text) => document.querySelector('#status').textContent.includes(text), text);
  const source = await legacyGrappleFixture();
  const fixture = (id) => ({ ...structuredClone(source), id, name: id, status: 'draft' });
  const chooseFile = async (name, contents) =>
    page.locator('#file').setInputFiles({
      name,
      mimeType: 'application/json',
      buffer: Buffer.from(contents),
    });
  const pick = (doc, name = doc.id + '.json') => chooseFile(name, JSON.stringify(doc));
  const delayed = (name) => page.waitForFunction((name) => window.delayedFiles.has(name), name);
  const release = (name) =>
    page.evaluate(async (name) => {
      await window.delayedFiles.get(name)();
      window.delayedFiles.delete(name);
      // Let the original onChange continuation finish, including synchronous open/report.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }, name);
  const versions = (id) =>
    page.evaluate(async (id) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('suplex-move-editor-versions', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const rows = await new Promise((resolve, reject) => {
        const request = db.transaction('versions').objectStore('versions').index('move').getAll(id);
        request.onsuccess = () => resolve(request.result.map((r) => r.doc));
        request.onerror = () => reject(request.error);
      });
      db.close();
      return rows;
    }, id);
  const opened = async (id) => {
    await page.waitForFunction((id) => document.querySelector('#move').value === id, id);
    await status(id);
  };
  const saved = async (id) => {
    await opened(id);
    await page.waitForFunction(async (id) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('suplex-move-editor-versions', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const found = await new Promise((resolve, reject) => {
        const request = db.transaction('versions').objectStore('versions').index('move').count(id);
        request.onsuccess = () => resolve(request.result > 0);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return found;
    }, id);
  };

  // Older read resolves after the newer open and must never open or save its document.
  const older = fixture('acceptance_older_read'),
    newer = fixture('acceptance_newer_read');
  await pick(older, 'slow_older.json');
  await delayed('slow_older.json');
  await pick(newer);
  await saved(newer.id);
  await release('slow_older.json');
  assert.equal(await page.locator('#move').inputValue(), newer.id, 'Older read displaced the latest file');
  assert.deepEqual(await versions(older.id), []);
  assert.equal(await page.locator('#file').inputValue(), '');

  // Later catalogue choice supersedes an outstanding file, even when the read itself succeeds.
  const late = fixture('acceptance_late_read');
  await pick(late, 'slow_late.json');
  await delayed('slow_late.json');
  await page.selectOption('#move', 'legacy_grapple_ready');
  await status(source.name);
  await release('slow_late.json');
  assert.equal(await page.locator('#move').inputValue(), 'legacy_grapple_ready');
  assert.deepEqual(await versions(late.id), []);

  // A stale malformed file should not replace the current status with an unrelated error.
  await chooseFile('slow_bad.json', 'not JSON');
  await delayed('slow_bad.json');
  await pick(newer);
  await opened(newer.id);
  const before = await page.locator('#status').textContent();
  await release('slow_bad.json');
  assert.equal(await page.locator('#status').textContent(), before);

  // A latest invalid file still reports the error, clears its input, and can be retried.
  await chooseFile('retry.json', 'not JSON');
  await status('SyntaxError');
  assert.equal(await page.locator('#file').inputValue(), '');
  const invalid = fixture('acceptance_draft_backup');
  invalid.results.find((r) => r.id === 'hit').impact = null;
  await pick(invalid, 'retry.json');
  await saved(invalid.id);
  await status('a hit needs an impact');
  const original = await versions(invalid.id);
  assert.deepEqual(original.at(-1), invalid);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', invalid.id);
  await status('a hit needs an impact');

  const rejects = [];
  page.on('download', (file) => rejects.push(file.suggestedFilename()));
  await button('Export JSON').click();
  await status('a hit needs an impact');
  await button('Ready').click();
  await status('a hit needs an impact');
  assert.deepEqual(rejects, []);
  await page.locator('#menu-files > summary').click();
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download draft backup').click()]);
  assert.equal(download.suggestedFilename(), invalid.id + '.draft-backup.json');
  const backup = await readFile(await download.path(), 'utf8');
  assert.deepEqual(JSON.parse(backup), invalid);
  await status('not game-ready');
  assert.deepEqual(await versions(invalid.id), original);
  // The backup is exactly the same editable Draft, accepted by Open JSON without false readiness.
  await page.selectOption('#move', 'legacy_grapple_ready');
  await status(source.name);
  await chooseFile(download.suggestedFilename(), backup);
  await opened(invalid.id);
  await status('a hit needs an impact');
  assert.deepEqual(errors, []);
  console.log(
    'PASS Open JSON newest wins, deliberate selection cancels older read, stale errors ignored, retry and draft backup.'
  );
} finally {
  await browser.close();
}
