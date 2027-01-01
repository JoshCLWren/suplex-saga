import assert from 'node:assert/strict';
export async function checkBodyDrag(page, download) {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.selectOption('#move', 'legacy_grapple_ready');
    await page.selectOption('#outcome', 'hit');
    await page.waitForSelector('[aria-label="attacker leftElbow"]');
    await page.locator('#key').selectOption({ index: 0 });
    const before = await download('body-before-' + width + '.json');
    // An actual body hit through the canvas, not a marker click.
    const p = await page.locator('#view-first [aria-label="attacker chest"]').evaluate((el) => {
      const stage = document.getElementById('view-first').getBoundingClientRect();
      document.querySelectorAll('.marker').forEach((marker) => (marker.style.pointerEvents = 'none'));
      return { x: stage.x + Number(el.dataset.bodyX), y: stage.y + Number(el.dataset.bodyY) };
    });
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('selected'));
    assert.deepEqual(await download('body-click-' + width + '.json'), before, 'selection must not edit the move');
    const elbow = page.locator('#view-first [aria-label="attacker leftElbow"]');
    const box = await elbow.boundingBox();
    assert(box);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 18, box.y + box.height / 2 - 25, { steps: 4 });
    await page.mouse.up();
    const after = await download('body-after-' + width + '.json');
    const previous = before.results[0].poses[0].attacker,
      changed = after.results[0].poses[0].attacker;
    assert.notDeepEqual(changed.leftHand.elbow, previous.leftHand.elbow);
    for (const h of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'])
      assert.deepEqual(changed[h].target, previous[h].target);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.deepEqual(await download('body-undone-' + width + '.json'), before);
    console.log('PASS direct canvas body select, elbow drag, anchors preserved, undo', width, height);
  }
}
