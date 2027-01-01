import { openMenu, closeMenu } from './workspace.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const marker = (page, pane) => page.locator('#' + pane + ' .marker[aria-label="attacker hips"]');
const snapshot = async (page) => {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export JSON').click()]);
  return JSON.parse(await readFile(await file.path(), 'utf8'));
};
const hips = (doc, key) => doc.results.find((r) => r.id === 'hit').poses.find((p) => p.id === key).attacker.hips;
async function drag(page, pane, dx) {
  const box = await marker(page, pane).boundingBox();
  assert(box);
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

/** Two cameras, one document and one transaction. The reference loader is the same as the other UI checks. */
export async function checkDualView(page, folder) {
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Legacy Grapple Fixture'));
  await page.selectOption('#outcome', 'hit');
  await page.selectOption('#key', { index: 0 });
  assert.equal(await page.locator('#view-first').getAttribute('data-view'), 'front');
  assert.equal(await page.locator('#view-second').getAttribute('data-view'), 'side');
  await page.locator('#view-first .view-label').click();
  await openMenu(page, 'views');
  await button(page, 'Top').click();
  assert.equal(await page.locator('#view-first').getAttribute('data-view'), 'top');
  assert.equal(await page.locator('#view-second').getAttribute('data-view'), 'side');
  await button(page, 'Front').click();
  await closeMenu(page, 'views');

  const before = await snapshot(page);
  const key = await page.locator('#key').inputValue();
  const old = hips(before, key);
  const save = page.locator('[aria-label="Saved versions"]');
  const revisionCount = () => save.locator('option').count();
  const oldCount = await revisionCount();
  const sideBefore = await marker(page, 'view-second').boundingBox();
  await drag(page, 'view-first', 24);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('output')].some((o) => o.textContent === 'Draft saved')
  );
  const front = await snapshot(page);
  const f = hips(front, key);
  assert(Math.abs(f.right - old.right) > 0.04);
  assert(Math.abs(f.forward - old.forward) < 0.001);
  const sideAfter = await marker(page, 'view-second').boundingBox();
  assert(Math.abs(sideAfter.y - sideBefore.y) > 0.2 || Math.abs(sideAfter.x - sideBefore.x) > 0.2);
  assert((await revisionCount()) === oldCount + 1 || (await revisionCount()) === oldCount + 2);
  await button(page, 'Undo').click();
  assert.deepEqual((await snapshot(page)).results, before.results);
  assert.equal(await page.locator('#key').inputValue(), key);

  const frontBefore = await marker(page, 'view-first').boundingBox();
  await drag(page, 'view-second', 24);
  const side = await snapshot(page);
  const b = hips(side, key);
  assert(Math.abs(b.forward - old.forward) > 0.04);
  assert(Math.abs(b.right - old.right) < 0.001);
  const frontAfter = await marker(page, 'view-first').boundingBox();
  assert(Math.abs(frontAfter.y - frontBefore.y) > 0.2 || Math.abs(frontAfter.x - frontBefore.x) > 0.2);
  await button(page, 'Undo').click();
  assert.deepEqual((await snapshot(page)).results, before.results);
  assert.equal(await page.locator('#key').inputValue(), key);

  // One intermediate key is authored regardless of which view starts the drag.
  const hit = before.results.find((r) => r.id === 'hit');
  const between = (hit.poses[0].seconds + hit.poses[1].seconds) / 2;
  await page.locator('#timeline').evaluate((e, value) => {
    e.value = String(value);
    e.dispatchEvent(new Event('input'));
  }, between);
  await drag(page, 'view-first', 18);
  const inserted = await snapshot(page);
  assert.equal(inserted.results.find((r) => r.id === 'hit').poses.length, hit.poses.length + 1);
  await button(page, 'Undo').click();
  assert.deepEqual((await snapshot(page)).results, before.results);

  assert.equal(await page.locator('.view-pane .clip-overlay').count(), 2);
  await openMenu(page, 'scene');
  await page.uncheck('#clip-show');
  await closeMenu(page, 'scene');
  await page.waitForFunction(() => document.querySelector('#clip-summary').textContent === 'Clipping hidden');
  const pixels = await page.locator('.clip-overlay').evaluateAll((cs) =>
    cs.map((c) => {
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      return {
        width: c.width,
        height: c.height,
        alpha: data.filter((v, i) => i % 4 === 3 && v !== 0).length,
        rgb: data.filter((v, i) => i % 4 !== 3 && v !== 0).length,
      };
    })
  );
  assert(
    pixels.every((p) => p.alpha === 0),
    JSON.stringify(pixels)
  );
  await openMenu(page, 'scene');
  await page.check('#clip-show');
  await closeMenu(page, 'scene');
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const fit = await page.evaluate(() => {
      const panes = [...document.querySelectorAll('.view-pane')].map((p) => p.getBoundingClientRect().toJSON());
      return {
        panes,
        transport: document.querySelector('.transport').getBoundingClientRect().bottom,
        scroll: document.documentElement.scrollHeight,
      };
    });
    const [a, d] = fit.panes;
    assert(a.height > 100 && d.height > 100 && a.width > 100 && d.width > 100);
    assert(width > 700 ? a.right <= d.left : a.bottom <= d.top);
    assert(fit.transport <= height && fit.scroll <= height);
    for (const pane of ['view-first', 'view-second']) assert(await marker(page, pane).isVisible());
    await page.screenshot({ path: join(folder, 'dual-' + width + 'x' + height + '.png') });
  }
  console.log(
    'PASS simultaneous Front/Side cameras, two-axis drag, shared undo/save, intermediate key, clipping and phone layout'
  );
}
