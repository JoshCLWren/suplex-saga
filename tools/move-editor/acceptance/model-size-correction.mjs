import { openMenu, closeMenu } from './workspace.mjs';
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

  const a = page.getByLabel('attacker size correction', { exact: true }),
    d = page.getByLabel('defender size correction', { exact: true });
  const waitForMen = () =>
    page.waitForFunction(() => document.querySelector('#status').textContent.includes('Ready; select a key'));
  const idA = await page.locator('#attacker').inputValue(),
    idD = await page.locator('#defender').inputValue();
  assert.notEqual(idA, idD);
  const initialA = await a.locator('option').first().textContent();
  const initialD = await d.locator('option').first().textContent();
  assert.match(initialA, /Auto: (small|medium|huge)/);
  assert.match(initialD, /Auto: (small|medium|huge)/);
  assert.notEqual(initialA, initialD, 'reference loader uses two differently sized men');
  await openMenu(page, 'pose');
  const choice = initialA.includes('huge') ? 'small' : 'huge';
  await a.selectOption(choice);
  assert.equal(await page.evaluate((id) => localStorage.getItem('suplex-editor.size.' + id), idA), choice);
  assert.equal(await d.inputValue(), '');
  await closeMenu(page, 'pose');
  await page.selectOption('#defender', idA);
  await waitForMen();
  await openMenu(page, 'pose');
  assert.equal(await a.inputValue(), choice);
  assert.equal(await d.inputValue(), choice);
  assert.equal(await a.locator('option').first().textContent(), await d.locator('option').first().textContent());
  await closeMenu(page, 'pose');
  await page.selectOption('#attacker', idD);
  await waitForMen();
  await openMenu(page, 'pose');
  assert.equal(await a.inputValue(), '');
  assert.equal(await d.inputValue(), choice);
  await closeMenu(page, 'pose');
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#attacker', idA);
  await page.selectOption('#defender', idA);
  await waitForMen();
  await openMenu(page, 'pose');
  assert.equal(await a.inputValue(), choice);
  assert.equal(await d.inputValue(), choice);
  await d.selectOption('');
  assert.equal(await a.inputValue(), '');
  assert.equal(await d.inputValue(), '');
  assert.equal(await page.evaluate((id) => localStorage.getItem('suplex-editor.size.' + id), idA), null);
  await closeMenu(page, 'pose');
  await page.reload();
  await page.waitForSelector('.marker');
  await openMenu(page, 'pose');
  assert.equal(await a.inputValue(), '');
  assert.equal(await d.inputValue(), '');
  assert.deepEqual(errors, []);
  console.log(
    'PASS measured auto sizes differ; correction follows same roster ID across roles, survives reload, resets for both slots and is removed durably.'
  );
} finally {
  await browser.close();
}
