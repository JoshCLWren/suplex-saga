import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkRotationGesture(page) {
  await page.selectOption('#move', 'legacy_grapple_ready');
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Legacy Grapple Fixture'));
  await page.selectOption('#outcome', 'hit');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dump = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
    return JSON.parse(await readFile(await file.path(), 'utf8'));
  };
  const base = await dump(),
    track = page.locator('#timeline');
  const duration = Number(await track.getAttribute('max'));
  const scrub = () =>
    track.evaluate((t, seconds) => {
      t.value = String(seconds);
      t.dispatchEvent(new Event('input', { bubbles: true }));
    }, duration * 0.13);
  async function rotate(cancel) {
    const grip = await page.locator('#view-first [aria-label="Rotate attacker"]').boundingBox(),
      hips = await page.locator('#view-first [aria-label="attacker hips"]').boundingBox();
    assert(grip && hips);
    await page.evaluate(() =>
      window.addEventListener(
        'pointerdown',
        (e) => {
          window.rotationPointer = e.pointerId;
        },
        { capture: true, once: true }
      )
    );
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(hips.x + hips.width / 2, hips.y + hips.height / 2 - 80, { steps: 7 });
    if (cancel === 'escape') await page.keyboard.press('Escape');
    if (cancel === 'pointer')
      await page.evaluate(() =>
        window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.rotationPointer, bubbles: true }))
      );
    await page.mouse.up();
  }
  const waitSave = () =>
    page.waitForFunction(() =>
      [...document.querySelectorAll('output')].some((n) => /version saved|Draft saved/.test(n.textContent))
    );
  await scrub();
  await rotate('escape');
  assert.deepEqual(await dump(), base);
  await scrub();
  await rotate('pointer');
  assert.deepEqual(await dump(), base);
  await scrub();
  await rotate();
  await waitSave();
  assert.equal((await dump()).results[0].poses.length, base.results[0].poses.length + 1);
  await page.click('#undo');
  await waitSave();
  assert.deepEqual(await dump(), base);
  await page.reload();
  await page.waitForSelector('.marker');
  assert.deepEqual(await dump(), base);
  console.log('PASS rotation cancels Escape/pointercancel, one Undo reverses insertion + rotation, reload exact');
}
