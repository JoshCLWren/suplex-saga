import { openMenu, closeMenu } from './workspace.mjs';
import assert from 'node:assert/strict';
const at = (doc, id) => doc.results.find((r) => r.id === 'hit').poses.find((p) => p.id === id);
const bodyPoint = (locator) =>
  locator.evaluate((el) => {
    const pane = el.closest('.view-pane').getBoundingClientRect();
    return { x: pane.x + Number(el.dataset.bodyX), y: pane.y + Number(el.dataset.bodyY) };
  });
async function dragTo(page, from, to) {
  const b = await from.boundingBox();
  assert(b);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}
export async function checkStickyDrop(page, download) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.selectOption('#outcome', 'hit');
  await page.selectOption('#key', { index: 0 });
  await page.selectOption('#manipulation-mode', 'pose');
  for (const pane of ['view-first', 'view-second']) {
    const view = page.locator('#' + pane);
    await view.locator('.view-label').click();
    await openMenu(page, 'views');
    await page.getByRole('button', { name: 'Side', exact: true }).click();
    await closeMenu(page, 'views');
    const key = await page.locator('#key').inputValue(),
      before = await download('sticky-before-' + pane + '.json');
    const hand = view.locator('[aria-label="attacker leftHand"]');
    const chest = view.locator('[aria-label="defender chest"]');
    await dragTo(page, hand, await bodyPoint(chest));
    const after = await download('sticky-after-' + pane + '.json');
    const a = at(after, key).attacker,
      b = at(before, key).attacker;
    assert.equal(a.leftHand.target.kind, 'body', JSON.stringify(a.leftHand.target));
    assert.equal(a.leftHand.target.who, 'defender');
    assert.equal(a.leftHand.shape, 'grip');
    for (const limb of ['rightHand', 'leftFoot', 'rightFoot']) assert.deepEqual(a[limb], b[limb]);
    assert((await hand.getAttribute('aria-description'))?.includes('holds defender'));
    const old = await bodyPoint(hand);
    const hip = view.locator('[aria-label="defender hips"]'),
      rect = await hip.boundingBox();
    assert(rect);
    await dragTo(page, hip, { x: rect.x + rect.width / 2 + 7, y: rect.y + rect.height / 2 - 7 });
    const moved = await download('sticky-follow-' + pane + '.json');
    assert.deepEqual(at(moved, key).attacker.leftHand.target, a.leftHand.target);
    const next = await bodyPoint(hand);
    assert(Math.hypot(next.x - old.x, next.y - old.y) > 0.1);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.deepEqual((await download('sticky-undo-follow-' + pane + '.json')).results, after.results);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.deepEqual((await download('sticky-undo-attach-' + pane + '.json')).results, before.results);
    console.log('PASS body drop and sticky follow', pane);
  }
}
