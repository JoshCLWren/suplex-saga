import assert from 'node:assert/strict';
export async function openMenu(page, name) {
  const menu = page.locator('#menu-' + name);
  if ((await menu.getAttribute('open')) === null) await menu.locator(':scope > summary').click();
}
export async function closeMenu(page, name) {
  const menu = page.locator('#menu-' + name);
  if ((await menu.getAttribute('open')) !== null) await menu.locator(':scope > summary').click();
}
/** Real UI at both sizes: all primary actions in view, keyboard disclosure, and
 * advanced panels overlay the stage instead of stealing its rendering space. */
export async function checkWorkspace(page) {
  await page.selectOption('#move', 'legacy_grapple_ready');
  for (const [width, height, minStage] of [
    [1280, 800, 500],
    [390, 844, 450],
  ]) {
    await page.setViewportSize({ width, height });
    const stage = await page.locator('#stage').boundingBox();
    assert(stage && stage.height >= minStage, JSON.stringify(stage));
    const data = await page.evaluate(() => {
      const ids = [
        'move',
        'outcome',
        'attacker',
        'defender',
        'key',
        'undo',
        'export',
        'manipulation-mode',
        'turn-later',
        'pairing',
        'play',
        'timeline',
      ];
      const fits = (el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      };
      const primary =
        ids.every((id) => fits(document.getElementById(id))) &&
        [...document.querySelectorAll('#quick-poses button')].every(fits);
      return {
        primary,
        scrollHeight: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth,
        stageHeight: document.querySelector('#stage').clientHeight,
        controlsHeight: document.querySelector('.editor-controls').clientHeight,
      };
    });
    assert(data.primary, JSON.stringify(data));
    assert(data.scrollHeight <= height && data.scrollWidth <= width, JSON.stringify(data));
    for (const name of ['views', 'pose', 'scene', 'files']) {
      const menu = page.locator('#menu-' + name),
        summary = menu.locator(':scope > summary');
      await summary.focus();
      await page.keyboard.press('Enter');
      assert.notEqual(await menu.getAttribute('open'), null);
      const advanced = menu.locator('.workspace-popup');
      assert(await advanced.isVisible());
      await page.keyboard.press('Tab');
      assert(
        await advanced.evaluate((el) => el.contains(document.activeElement)),
        name + ' first control is keyboard reachable'
      );
      const opened = await page.locator('#stage').boundingBox();
      assert.equal(opened.height, stage.height, 'opening advanced controls resized stage');
      assert.equal(await page.locator('.workspace-menu[open]').count(), 1);
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('open'), null);
      assert(await summary.evaluate((el) => document.activeElement === el));
    }
    console.log('PASS compact workspace and keyboard disclosures', width, height, data);
  }
}
