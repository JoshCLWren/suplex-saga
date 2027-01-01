// Build first; run with Chrome (or CHROMIUM_PATH) and actual roster assets.
// The phone drill must keep its one saved attempt, timing and reward across physical rotations.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '../..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
};
const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.join(root, name === '/' ? 'index.html' : decodeURIComponent(name));
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(data);
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const portrait = { width: 390, height: 844 };
  const landscape = { width: 844, height: 390 };
  const context = await browser.newContext({
    viewport: portrait,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.route('https://cdn.jsdelivr.net/npm/phaser@**', (route) =>
    route.fulfill({
      path: path.join(root, 'node_modules/phaser/dist/phaser.min.js'),
      contentType: 'application/javascript',
    })
  );
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.locator('#btn-start-new').click();
  await page.locator('[data-model-id=kojiro-sakamoto]').click();
  await page.locator('[data-c=start]').click();
  await page.waitForSelector('.gym-panel');
  const cash = await page.locator('.gym-hero p').last().innerText();
  await page.locator('[data-gym-drill]').tap();
  await page.waitForFunction(() => document.querySelector('.conditioning-board progress')?.value > 20);
  const board = await page.locator('[data-drill-canvas]').elementHandle();
  await page.setViewportSize(landscape);
  await page.waitForTimeout(300);
  assert(
    await board.evaluate((e) => e === document.querySelector('[data-drill-canvas]')),
    'Rotation replaced active drill'
  );
  await page.locator('[data-drill-pause]').tap();
  const progress = () => page.locator('.conditioning-board progress').evaluate((e) => e.value);
  const pausedAt = await progress();
  await page.setViewportSize(portrait);
  await page.waitForTimeout(300);
  assert.equal(await progress(), pausedAt, 'Rotation advanced a paused drill');
  await page.locator('[data-drill-pause]').tap();
  for (let leg = 1; leg <= 6; leg++) {
    await page.waitForFunction(
      (i) => document.querySelector('[data-drill-status]')?.textContent.startsWith(`Rebound ${i}/`),
      leg
    );
    await page.waitForFunction(() => document.querySelector('[data-drill-tap]')?.textContent === 'TAP NOW!');
    await page.waitForTimeout(100);
    await page.locator('[data-drill-tap]').tap();
    if (leg === 2) await page.setViewportSize(landscape);
    if (leg === 4) await page.setViewportSize(portrait);
  }
  await page.waitForSelector('[data-drill-result]');
  assert.match(await page.locator('[data-drill-result]').innerText(), /12\/12 timing points/);
  assert.match(await page.locator('[data-drill-reward]').innerText(), /\+14 XP; \+6 stamina/);
  await page.setViewportSize(landscape);
  await page.waitForTimeout(300);
  assert(await page.locator('[data-drill-result]').isVisible(), 'Rotation erased drill result');
  await page.locator('[data-drill-done]').tap();
  assert.equal(await page.locator('.gym-hero p').last().innerText(), cash, 'Drilling changed cash');
  assert.equal(await page.locator('[data-gym-drill]').isDisabled(), true);
  await page.reload();
  await page.locator('#btn-continue').click();
  await page.waitForSelector('.gym-panel');
  assert.equal(await page.locator('[data-gym-drill]').isDisabled(), true, 'Reload granted another attempt');
  assert.match(await page.locator('.gym-drills').innerText(), /\+6 stamina next match/);
  assert.deepEqual(errors, []);
  console.log(
    'Drill rotation: retained active board, paused time, perfect six-touch score, result and one saved attempt.'
  );
} finally {
  await browser.close();
  server.close();
}
