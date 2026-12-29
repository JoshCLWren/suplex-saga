import assert from 'node:assert/strict';

/** Same editor and named poses, stand-in model loader. Real mesh judgements remain local. */
export async function checkViewports(page) {
  await page.selectOption('#move', 'german_suplex');
  await page.waitForFunction(() => document.querySelectorAll('#ticks button').length >= 15);
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const ticks = [...document.querySelectorAll('#ticks button')];
      const names = [...document.querySelector('#key').options].map((o) => o.value);
      return {
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        stageTop: box('#stage').top,
        stageHeight: box('#stage').height,
        timelineBottom: box('.transport').bottom,
        keys: ticks.length,
        namedAndPickable: ticks.every((b, i) => b.title.startsWith(names[i] + ' (') && !b.disabled),
        overlappingText: ticks.filter((b) => parseFloat(getComputedStyle(b).fontSize) !== 0).length,
      };
    });
    assert(bounds.stageHeight >= height * 0.4, JSON.stringify(bounds));
    assert(bounds.scrollWidth <= width && bounds.scrollHeight <= height, JSON.stringify(bounds));
    assert(bounds.timelineBottom <= height, JSON.stringify(bounds));
    assert(bounds.namedAndPickable && bounds.overlappingText === 0, JSON.stringify(bounds));
    await page.selectOption('#key', 'bridge');
    assert.equal(await page.locator('#key').inputValue(), 'bridge');
    console.log('PASS dense timeline and stage visibility', width, height, bounds);
  }
}
