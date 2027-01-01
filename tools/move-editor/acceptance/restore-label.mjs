import { routeLegacyGrappleFixture } from './legacy-grapple-fixture.mjs';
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
  await routeLegacyGrappleFixture(page);
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  await page.selectOption('#move', 'legacy_grapple_ready');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
    return JSON.parse(await readFile(await file.path(), 'utf8'));
  };
  const original = await download();
  await page.selectOption('#outcome', original.results[0].id);
  await page.locator('#key').selectOption({ index: 2 });
  const dialog = page.getByRole('dialog', { name: 'Move rules' });
  const rules = async () => {
    await openMenu(page, 'files');
    await button('Move rules').click();
    await dialog.waitFor();
  };
  const apply = async () => {
    await dialog.getByRole('button', { name: 'Apply rules' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  };
  await rules();
  await dialog.getByLabel('Display name').fill('First grapple fixture');
  await apply();
  const first = await download();
  const history = page.getByLabel('Saved versions');
  const previous = await history.locator('option').first().getAttribute('value');
  await rules();
  await dialog.getByLabel('Display name').fill('Second grapple fixture');
  await apply();
  const second = await download();
  await openMenu(page, 'files');
  await history.selectOption(previous);
  await button('Restore version').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  const restored = await download();
  assert.deepEqual(restored, first);
  console.log('Restore:', restored.name, 'picker:', await page.locator('#move option:checked').textContent());
  assert.equal(await page.locator('#move option:checked').textContent(), first.name);
  await button('Undo').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.deepEqual(await download(), second);
  assert.equal(await page.locator('#move option:checked').textContent(), second.name);
  await openMenu(page, 'files');
  await history.selectOption(previous);
  const revisionCount = await history.locator('option').count();
  await button('Restore version').click();
  await page.waitForFunction(
    (n) => document.querySelector('[aria-label="Saved versions"]').options.length > n,
    revisionCount
  );
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  await page.reload();
  await page.waitForSelector('.marker');
  await page.waitForFunction(
    () => document.querySelector('#move option:checked').textContent === 'First grapple fixture'
  );
  assert.deepEqual(await download(), first);
  await openMenu(page, 'files');
  const bundled = button('Open bundled version');
  await bundled.waitFor();
  const count = await history.locator('option').count();
  await bundled.click();
  assert.equal(await page.locator('#move option:checked').textContent(), original.name);
  assert.deepEqual(await download(), original);
  assert.equal(await history.locator('option').count(), count);

  // A Restore that finishes while another move is being fetched must update
  // only the restored ID's label; it must not cancel the newer picker choice.
  let release;
  const fetching = new Promise((resolve) => {
    release = resolve;
  });
  let requested;
  const requestedMove = new Promise((resolve) => {
    requested = resolve;
  });
  await page.route('**/moves/camel_clutch.json', async (route) => {
    requested();
    await fetching;
    await route.continue();
  });
  await page.selectOption('#move', 'camel_clutch');
  await requestedMove;
  await openMenu(page, 'files');
  await history.selectOption(previous);
  await button('Restore version').click();
  await page.waitForFunction(
    () => document.querySelector('#move option[value="legacy_grapple_ready"]').textContent === 'First grapple fixture'
  );
  assert.equal(await page.locator('#move').inputValue(), 'camel_clutch');
  release();
  await page.waitForFunction(() => document.querySelector('#move option:checked').textContent === 'Camel Clutch');
  assert.equal((await download()).id, 'camel_clutch');
  assert.deepEqual(errors, []);
  console.log('Restore label, Undo, reload PASS');
} finally {
  await browser.close();
}
