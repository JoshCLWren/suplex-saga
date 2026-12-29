// Actual title-screen import workflow using disposable browser storage, not the roster assets.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const api = 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
const threeFolder = dirname(require.resolve('three'));
const loader = await readFile(new URL('../move-editor/acceptance/reference-loader.mjs', import.meta.url), 'utf8');
const module = await readFile(join(threeFolder, 'three.module.js'), 'utf8');
const clone = (await readFile(join(threeFolder, '../examples/jsm/utils/SkeletonUtils.js'), 'utf8')).replace(
  /from ['"]three['"]/g,
  "from '" + api + "'"
);
const phaser = new URL('../../node_modules/phaser/dist/phaser.min.js', import.meta.url).pathname;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
// Actual game title/create flow with disposable reference assets; no real roster preview quality claim.
const mode = process.argv.includes('--baseline') ? 'before' : 'after';
const folder = process.env.SELECTOR_PROOF ?? '/tmp/selector-proof';
await mkdir(folder, { recursive: true });
const pool = JSON.parse(await readFile(new URL('../../src/data/openPool.json', import.meta.url), 'utf8'));
const base = process.env.GAME_URL ?? 'http://127.0.0.1:8000';
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    const phone = width < 900;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await context.route('https://cdn.jsdelivr.net/npm/phaser@*/dist/phaser.min.js', (route) =>
      route.fulfill({ path: phaser, contentType: 'text/javascript' })
    );
    await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
      const url = route.request().url();
      const body = url.includes('GLTFLoader')
        ? loader
        : url.includes('DRACOLoader')
          ? 'export class DRACOLoader {setDecoderPath(){return this;}setDecoderConfig(){return this;}}'
          : url.includes('SkeletonUtils')
            ? clone
            : module;
      return route.fulfill({ body, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    });
    await context.route('**/assets/3d/faces/sheet*.webp', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#475569"/><text x="10" y="20" fill="white">SYNTHETIC</text></svg>',
      })
    );
    await page.goto(base);
    await page.waitForFunction(() => {
      const b = document.querySelector('#btn-start-new');
      return b && !b.disabled;
    });
    await page.locator('#btn-start-new').click();
    const choose = page.locator('[data-c=choose]');
    const preview = page.locator('[data-c=face]');
    await choose.click();
    const sheet = page.locator('.face-picker');
    const search = sheet
      .getByRole('textbox', { name: 'Find a name' })
      .or(sheet.getByRole('searchbox', { name: 'Find a name' }));
    const back = sheet.getByRole('button', { name: 'BACK' });
    const tile = sheet.locator('.face-tile:visible');
    await sheet.waitFor();
    await page.waitForFunction(() => document.querySelector('.face-tile .face')?.style.backgroundImage.length > 0);
    await page.screenshot({ path: join(folder, mode + '-' + width + 'x' + height + '.png') });
    const metrics = await sheet.evaluate((node) => {
      const g = node.querySelector('.face-grid');
      return {
        active: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.getAttribute('data-c'),
        tiles: node.querySelectorAll('.face-tile:not([hidden])').length,
        scroll: g.scrollHeight,
        gridHeight: g.clientHeight,
        horizontal: g.scrollWidth > g.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
      };
    });
    console.log(mode, width, height, metrics);
    if (mode === 'before') {
      await search.fill('not-a-real-wrestler');
      assert.equal(await tile.count(), 0);
      await page.screenshot({ path: join(folder, mode + '-empty-' + width + '.png') });
      console.log('before empty text', await sheet.innerText());
      await page.keyboard.press('Escape');
      console.log('before Escape closes', (await sheet.count()) === 0);
      if (await sheet.count()) await back.click();
      await context.close();
      continue;
    }

    assert.equal(metrics.horizontal, false);
    assert(metrics.pageWidth <= width + 1);
    assert(metrics.tiles <= 48);
    assert.equal(metrics.active, phone ? 'back' : 'Find a name');
    assert.equal(await sheet.getAttribute('aria-label'), 'Choose wrestler');
    assert(await sheet.evaluate((node) => node instanceof HTMLDialogElement && node.open));
    await page.keyboard.press('Tab');
    assert(await sheet.evaluate((node) => node.contains(document.activeElement)), 'Tab belongs to modal');
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    assert(await choose.evaluate((node) => document.activeElement === node));

    await preview.focus();
    await page.keyboard.press('Enter');
    await sheet.waitFor();
    await back.click();
    await sheet.waitFor({ state: 'detached' });
    assert(await preview.evaluate((node) => document.activeElement === node));
    await choose.click();
    const previous = sheet.getByRole('button', { name: 'Previous', exact: true });
    const next = sheet.getByRole('button', { name: 'Next', exact: true });
    assert(await previous.isDisabled());
    assert(await next.isEnabled());
    const all = [];
    do {
      all.push(...(await tile.evaluateAll((rows) => rows.map((row) => row.dataset.modelId))));
      if (await next.isDisabled()) break;
      await next.click();
      assert.equal(await sheet.locator('.face-grid').evaluate((el) => el.scrollTop), 0);
    } while (all.length < pool.length);
    assert.deepEqual(
      all,
      pool.map((entry) => entry[0]),
      'every roster identity is browseable exactly once'
    );
    const last = pool.at(-1);
    const lastTile = tile.last();
    assert.equal(await lastTile.getAttribute('data-model-id'), last[0]);
    await lastTile.focus();
    await page.keyboard.press('Enter');
    await sheet.waitFor({ state: 'detached' });
    assert.equal(await page.locator('[data-c=name]').inputValue(), last[1]);
    // The selected preview uses the same source sheet/cell, not a new asset.
    const style = await preview.evaluate((el) => ({
      image: el.style.backgroundImage,
      position: el.style.backgroundPosition,
    }));
    assert(style.image.includes('sheet' + Math.floor(last[2] / 48) + '.webp'));
    const cell = last[2] % 48;
    const wantedPosition = [((cell % 8) / 7) * 100, (Math.floor(cell / 8) / 5) * 100];
    style.position
      .split(' ')
      .map(parseFloat)
      .forEach((v, i) => assert(Math.abs(v - wantedPosition[i]) < 0.01));

    await choose.click();
    await sheet.locator('.face-grid').evaluate((el) => (el.scrollTop = el.scrollHeight));
    const sample = pool.find((entry) => entry[1].toLowerCase().includes('akira')) ?? pool[0];
    await search.fill(sample[1].toUpperCase());
    assert.equal(await sheet.locator('.face-grid').evaluate((el) => el.scrollTop), 0);
    assert((await tile.count()) > 0);
    assert.equal(await previous.isDisabled(), true);
    assert(
      await tile.evaluateAll(
        (rows, q) => rows.every((r) => r.textContent.toLowerCase().includes(q)),
        sample[1].toLowerCase()
      )
    );
    await search.fill('not-a-real-wrestler');
    await search.press('Z'); // A real keypress must not invoke the title shortcut.
    assert(await sheet.isVisible());
    assert.equal(await tile.count(), 0);
    assert.match(await sheet.getByRole('status').innerText(), /No wrestlers found/i);
    assert(await next.isDisabled());
    assert(await previous.isDisabled());
    await page.screenshot({ path: join(folder, mode + '-empty-' + width + '.png') });
    await search.fill('');
    assert.equal(await tile.count(), 48);
    await back.click();
    await sheet.waitFor({ state: 'detached' });
    assert.equal(await page.locator('[data-c=name]').inputValue(), last[1]);
    assert.deepEqual(errors, []);
    await context.close();
  }
  if (mode === 'after')
    console.log(
      'PASS selector modal, focus return, Escape/Back, roster identities, pagination, search and empty feedback at all three viewports'
    );
} finally {
  await browser.close();
}
