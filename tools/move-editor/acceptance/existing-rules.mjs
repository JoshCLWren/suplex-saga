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
  let queued = 0;
  await page.route('**/ready-moves/queue', async (route) => {
    queued++;
    await route.abort();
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
  const selected = await page.locator('#key').inputValue();
  const dialog = page.getByRole('dialog', { name: 'Move rules' });
  const rules = async () => {
    await openMenu(page, 'files');
    await button('Move rules').click();
    await dialog.waitFor();
  };
  const fill = async () => {
    await dialog.getByLabel('Display name').fill('Polished Legacy Grapple Fixture');
    await dialog.getByLabel('Category').selectOption('strike');
    for (const [label, value] of [
      ['Stamina cost', '7'],
      ['Momentum cost', '5'],
      ['Power', '4'],
      ['Maximum foe health (%)', '75'],
      ['Minimum stamina (%)', '12'],
    ])
      await dialog.getByLabel(label, { exact: true }).fill(value);
    for (const stance of ['standing', 'turned_away']) await dialog.getByLabel('Foe ' + stance).check();
    for (const stance of ['down', 'on_top_rope']) await dialog.getByLabel('Foe ' + stance).uncheck();
  };
  const apply = async () => {
    await dialog.getByRole('button', { name: 'Apply rules' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  };
  await rules();
  assert.equal(await dialog.getByLabel('Display name').inputValue(), original.name);
  assert.equal(await dialog.getByLabel('Category').inputValue(), original.category);
  await dialog.getByLabel('Display name').fill(' ');
  await dialog.getByRole('button', { name: 'Apply rules' }).click();
  assert.match(await dialog.getByRole('status').textContent(), /display name/);
  await fill();
  await dialog.getByLabel('Power', { exact: true }).fill('11');
  await dialog.getByRole('button', { name: 'Apply rules' }).click();
  assert.match(await dialog.getByRole('status').textContent(), /Check Power/);
  await dialog.getByLabel('Power', { exact: true }).fill('4');
  await apply();
  const expected = {
    ...original,
    name: 'Polished Legacy Grapple Fixture',
    category: 'strike',
    status: 'draft',
    rules: { stamina: 7, momentum: 5, foe: ['standing', 'turned_away'], foeHealthMax: 75, myStaminaMin: 12, power: 4 },
  };
  assert.equal(await page.locator('#move').inputValue(), original.id);
  assert.equal(await page.locator('#move option:checked').textContent(), expected.name);
  assert.equal(await page.locator('#key').inputValue(), selected, 'metadata edit preserves current key');
  assert.deepEqual(await download(), expected);
  await button('Undo').click();
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  assert.deepEqual(await download(), original);
  assert.equal(await page.locator('#move option:checked').textContent(), original.name);
  await rules();
  await fill();
  await apply();
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(
    () => document.querySelector('#move option:checked').textContent === 'Polished Legacy Grapple Fixture'
  );
  assert.deepEqual(await download(), expected);

  await page.setViewportSize({ width: 390, height: 844 });
  await rules();
  assert.equal(await dialog.getByLabel('Display name').inputValue(), expected.name);
  const box = await dialog.boundingBox();
  assert(box && box.width <= 390 && box.height <= 844 && box.y >= 0, 'rules dialog remains visible on phone');
  await dialog.getByLabel('Category').selectOption('diving');
  await dialog.getByLabel('Foe standing').uncheck();
  await dialog.getByLabel('Foe turned_away').uncheck();
  await apply();
  const status = page.locator('#status');
  assert.match(await status.textContent(), /diving move starts/);
  assert.match(await status.textContent(), /name at least one position/);
  await rules();
  assert.equal(await dialog.getByLabel('Category').inputValue(), 'diving');
  assert.equal(await dialog.getByLabel('Foe standing').isChecked(), false);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await status.evaluate((el) => (el.textContent = 'Checking Ready'));
  await button('Ready').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  assert.equal(queued, 0);
  let exports = 0;
  page.on('download', () => exports++);
  await status.evaluate((el) => (el.textContent = 'Checking Export'));
  await button('Export JSON').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  assert.equal(exports, 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS existing move rule editing, one Undo, preserved key and exact posed data, reload/name, phone dialog, actionable invalid draft and strict release gate'
  );
} finally {
  await browser.close();
}
