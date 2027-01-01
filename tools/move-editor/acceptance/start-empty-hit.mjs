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
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');

  const button = (name) => page.getByRole('button', { name, exact: true });
  const status = (s) => page.waitForFunction((s) => document.querySelector('#status')?.textContent.includes(s), s);
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  const ids = await (await page.request.get(base + '/file-moves.json')).json();
  const fetchMove = async (id) => (await page.request.get(base + '/moves/' + id + '.json')).json();
  // Use a compatible real empty ID when available. Holds require a held pose and release;
  // this test completes a simple hit with only a second key and impact.
  let empty;
  for (const id of new Set(['roll_up', 'heavy_forearm', ...ids])) {
    if (!ids.includes(id)) continue;
    const value = await fetchMove(id);
    if (value.status === 'draft' && !['diving', 'hold'].includes(value.category) && value.results.length === 0) {
      empty = value;
      break;
    }
  }
  let source;
  for (const id of new Set(['snap_suplex', ...ids])) {
    if (!ids.includes(id) || id === empty?.id) continue;
    const value = await fetchMove(id);
    if (value.category !== 'diving' && value.results.some((r) => r.id === 'hit' && r.poses.length > 0)) {
      source = value;
      break;
    }
  }
  assert(source, 'Need a posed source');
  const hit = source.results.find((r) => r.id === 'hit');
  if (empty) await page.selectOption('#move', empty.id);
  else {
    empty = {
      ...source,
      id: 'acceptance_empty_hit',
      name: 'Acceptance Empty Hit',
      status: 'draft',
      category: 'strike',
      rules: { ...source.rules, foe: ['standing'] },
      results: [],
      sizeOverrides: [],
    };
    await page.locator('#file').setInputFiles({
      name: empty.id + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(empty)),
    });
  }
  await page.waitForFunction(
    (id) => document.querySelector('#move').value === id && document.querySelector('#outcome').options.length === 0,
    empty.id
  );
  await status(empty.name);
  await button('Start hit').waitFor();
  const dialog = page.getByRole('dialog', { name: 'Start hit for existing move' });
  const begin = async () => {
    await button('Start hit').click();
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByLabel('Source move').selectOption(source.id);
    await dialog.getByLabel('Source pose').locator('option').first().waitFor({ state: 'attached' });
    // Default to the opening key, but explicitly choose a later one if it exists.
    assert.equal(await dialog.getByLabel('Source pose').inputValue(), hit.poses[0].id);
  };
  await begin();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#outcome').locator('option').count(), 0);
  await begin();
  const chosen = hit.poses[1] ?? hit.poses[0];
  await dialog.getByLabel('Source pose').selectOption(chosen.id);
  await dialog.getByRole('button', { name: 'Use starting pose', exact: true }).click();
  await page.waitForSelector('.marker');
  await status('a hit needs an impact');
  assert.equal(await page.locator('#outcome').inputValue(), 'hit');
  assert.equal(await page.locator('#key').inputValue(), 'start');
  assert.equal(await button('Start hit').isVisible(), false);
  const saved = (hasHit) =>
    page.waitForFunction(
      async ({ id, hasHit }) => {
        const db = await new Promise((resolve, reject) => {
          const q = indexedDB.open('suplex-move-editor-versions', 1);
          q.onsuccess = () => resolve(q.result);
          q.onerror = () => reject(q.error);
        });
        const doc = await new Promise((resolve, reject) => {
          const q = db.transaction('versions').objectStore('versions').index('move').openCursor(id, 'prev');
          q.onsuccess = () => resolve(q.result?.value.doc);
          q.onerror = () => reject(q.error);
        });
        db.close();
        return !!doc && doc.results.some((r) => r.id === 'hit') === hasHit && doc.status === 'draft';
      },
      { id: empty.id, hasHit }
    );
  await saved(true);
  await button('Export JSON').click();
  await status('a hit needs an impact');
  await button('Ready').click();
  await status('needs a "miss" result');
  await button('Undo').click();
  await button('Start hit').waitFor({ state: 'visible' });
  await saved(false);
  // Empty Draft is the actual undo target, not a new ID.
  assert.equal(await page.locator('#move').inputValue(), empty.id);
  assert.equal(await page.locator('#outcome').locator('option').count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', empty.id);
  await button('Start hit').waitFor({ state: 'visible' });
  await begin();
  await dialog.getByRole('button', { name: 'Use starting pose', exact: true }).click();
  await page.waitForSelector('.marker');
  await saved(true);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', empty.id);
  await status('a hit needs an impact');
  await page.waitForSelector('.marker');
  assert.equal(await page.locator('#key').inputValue(), 'start');
  // The incomplete seed is a real editable timeline, so add a step and set its impact.
  await button('Add step here').click();
  await status('Added step_1');
  await page.locator('#menu-files > summary').click();
  await button('Set impact').click();
  await page.waitForFunction(() => document.querySelector('#key').value === 'step_1');
  const [download] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
  const result = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(result.id, empty.id);
  assert.equal(result.name, empty.name);
  assert.equal(result.category, empty.category);
  assert.deepEqual(result.rules, empty.rules);
  assert.equal(result.status, 'draft');
  assert.equal(result.results.length, 1);
  assert.deepEqual(result.results[0].poses[0], { ...hit.poses[0], id: 'start', seconds: 0, ease: 'steady' });
  assert.equal(result.results[0].poses.length, 2);
  assert.deepEqual(result.results[0].impact, { pose: 'step_1', sound: 'hit' });
  assert.deepEqual(result.results[0].contacts, []);
  assert.deepEqual(result.results[0].props, []);
  await button('Ready').click();
  await status('needs a "miss" result');
  console.log(
    'PASS existing ' +
      empty.id +
      ' start hit: cancel, selected source pose, strict gates, undo, phone reload, saved pose, add step and validated Draft export.'
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
