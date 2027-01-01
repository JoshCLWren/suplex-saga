// Test the real curated career selection on a running game (no synthetic portrait substitution).
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const folder = process.env.SELECTOR_PROOF ?? '/tmp/selector-proof';
await mkdir(folder, { recursive: true });
const models = JSON.parse(await readFile(new URL('../../src/data/sourceQualityModels.json', import.meta.url), 'utf8'));
const pool = models.filter((m) => m.gymRole === 'starter' || m.gymRole === 'bookable');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await context.route('https://cdn.jsdelivr.net/npm/phaser@*/dist/phaser.min.js', (route) =>
      route.fulfill({
        path: new URL('../../node_modules/phaser/dist/phaser.min.js', import.meta.url).pathname,
        contentType: 'text/javascript',
      })
    );
    await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:8000');
    await page.waitForFunction(() => !document.querySelector('#btn-start-new').disabled);
    await page.locator('#btn-start-new').click();
    const cards = page.locator('.career-card');
    await cards.first().waitFor();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.career-card .face')].every((e) => e.classList.contains('painted'))
    );
    assert.deepEqual(
      await cards.evaluateAll((rows) => rows.map((r) => r.dataset.modelId)),
      pool.map((m) => m.id)
    );
    assert.equal(await page.locator('input:visible, [data-type]:visible, [data-c=stable]:visible').count(), 0);
    await page.screenshot({ path: join(folder, 'roster-' + width + 'x' + height + '.png') });
    const target = pool.at(-1);
    const card = page.locator('[data-model-id="' + target.id + '"]');
    await card.click();
    assert.equal(await page.locator('[data-c=name]').innerText(), target.name);
    assert.match(await page.locator('.career-detail').innerText(), /STRONG AGAINST/);
    assert.match(await page.locator('.career-detail').innerText(), /WEAK TO/);
    assert.match(await page.locator('.create-vitals').innerText(), /Stamina/);
    assert(await page.locator('[data-c=start]').isVisible());
    const button = await page.locator('[data-c=start]').boundingBox();
    assert(button.y + button.height <= height + 1, 'start is in the viewport');
    await page.screenshot({ path: join(folder, 'detail-' + width + 'x' + height + '.png') });
    await page.locator('[data-c=back]').click();
    await card.click();
    await page.locator('[data-c=start]').click();
    await page.locator('.gym-panel').waitFor();
    assert.equal(await page.locator('[data-gym-name=hero]').innerText(), target.name);
    assert.equal(await page.locator('.gym-rival').count(), pool.length - 1);
    await page.reload();
    await page.waitForFunction(() => !document.querySelector('#btn-start-new').disabled);
    await page.locator('#btn-continue').click();
    await page.locator('.gym-panel').waitFor();
    assert.equal(await page.locator('[data-gym-name=hero]').innerText(), target.name);
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, pool.length, target.name, 'selection, start, Continue');
    await context.close();
  }
} finally {
  await browser.close();
}
