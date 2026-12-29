// Run against a locally served hosted build, e.g. node tools/move-editor/check-hosted.mjs http://127.0.0.1:8216
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    const touch = width < 1000;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const press = (selector) => (touch ? page.tap(selector) : page.click(selector));
    await page.route('**/save', (route) => route.fulfill({ status: 404 }));
    await page.goto(process.argv[2]);
    await page.waitForFunction(() => window.__moveEditor?.state.moves.length);
    console.log(width, await page.textContent('#status'));
    await page.selectOption('#move', 'snap_suplex');
    await press('#play');
    await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 0);
    await press('#play');
    const paused = await page.inputValue('#scrub');
    await page.waitForTimeout(350);
    assert.equal(await page.inputValue('#scrub'), paused);
    await page.locator('#scrub').fill('20');
    await press('[data-who=B]');
    await page.evaluate(() => scrollTo(0, 0));
    const point = await page.evaluate(() => {
      const { stage, handles } = window.__moveEditor;
      const rect = stage.canvas.getBoundingClientRect();
      const project = (bone) => bone.getWorldPosition(bone.position.clone()).project(stage.camera);
      for (const man of stage.men)
        for (const bone of man.bones) {
          const { x, y } = project(bone);
          if (!(Math.abs(x) < 1 && Math.abs(y) < 1)) throw Error('Cropped ' + bone.name);
        }
      const { x, y } = project(handles().handles.find((h) => h.who === 'B' && h.name === 'foot_l').bone);
      return { x: rect.left + ((1 + x) * rect.width) / 2, y: rect.top + ((1 - y) * rect.height) / 2 };
    });
    const cdp = await page.context().newCDPSession(page);
    for (const tool of ['joint', 'move', 'turn']) {
      if (tool !== 'joint') await press('[data-tool=' + tool + ']');
      await page.evaluate(() => scrollTo(0, 0));
      const box = await page.locator('#stage').boundingBox();
      const { x, y } = tool === 'joint' ? point : { x: box.x + box.width / 2, y: box.y + box.height * 0.8 };
      const pose = () => page.evaluate(() => window.__moveEditor.stage.readPair().B);
      const before = await pose();
      if (touch) {
        for (const [type, touchPoints] of [
          ['touchStart', [{ x, y }]],
          ['touchMove', [{ x: x + 32, y }]],
          ['touchEnd', []],
        ]) {
          await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        }
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 32, y);
        await page.mouse.up();
      }
      assert.notDeepEqual(await pose(), before, tool);
      await page.waitForFunction(() => window.__moveEditor.state.draft.keys.some((k) => k.frame === 20));
    }
    await press('[data-tab=timing]');
    const last = page.locator('#timinglist input').last();
    const end = Number(await last.inputValue());
    await last.fill(String(end + 3));
    await last.blur();
    assert.equal(await last.inputValue(), String(end + 3));
    await page.fill('#length', String(end + 10));
    await page.locator('#length').blur();
    assert.equal(await page.locator('#scrub').getAttribute('max'), String(end + 10));
    await press('#new-move');
    await press('[data-tab=borrow]');
    await press('#borrow-add');
    await press('[data-tab=save]');
    await page.fill('#save-name', 'test_move');
    for (const failure of ['use', 'save']) {
      await page.evaluate((failure) => {
        document.querySelector('#status').textContent = '';
        const deny = async () => {
          throw Error('Denied');
        };
        window.claude = { use: failure === 'use' ? deny : async () => ({ save: deny }) };
      }, failure);
      await press('#save-sheet');
      await page.getByText(/Not saved/).waitFor();
    }
    await page.evaluate(() => {
      delete window.claude;
    });
    const download = page.waitForEvent('download');
    await press('#save-sheet');
    const file = await download;
    assert.equal(file.suggestedFilename(), 'test_move.sheet.json');
    const sheet = JSON.parse(await readFile(await file.path(), 'utf8'));
    assert.equal(sheet.family, 'pose');
    assert.ok(sheet.keys.length > 1);
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
