// Actual title-screen import workflow using disposable browser storage, not the roster assets.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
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
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/phaser@*/dist/phaser.min.js', (route) =>
    route.fulfill({ path: phaser, contentType: 'text/javascript' })
  );
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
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
  await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:8000');
  const source = JSON.parse(await readFile(new URL('../../tests/fixtures/body_slam.json', import.meta.url), 'utf8'));
  const v1 = { ...source, id: 'history_test_move', name: 'History one', status: 'ready' };
  const v2 = { ...v1, name: 'History two' };
  const draft = { ...v2, name: 'History draft', status: 'draft' };
  const key = 'suplex.move-imports.v1';
  const stored = () => page.evaluate((key) => localStorage.getItem(key), key);
  const upload = async (move) => {
    await page.locator('#game-move-file').setInputFiles({
      name: move.id + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(move)),
    });
  };
  const status = (text) =>
    page.waitForFunction((s) => document.querySelector('#game-move-status')?.textContent.includes(s), text);
  const remove = (name) => page.getByRole('button', { name: 'Remove ' + name, exact: true });
  await upload(v1);
  await status('History one is available');
  const answer = (accept, expected) =>
    page.waitForEvent('dialog').then(async (dialog) => {
      assert.match(dialog.message(), expected);
      if (accept) await dialog.accept();
      else await dialog.dismiss();
    });
  const before = await stored();
  await Promise.all([upload(v2), answer(false, /Replace imported move/)]);
  await status('replacement not imported');
  assert.equal(await stored(), before);
  await Promise.all([upload(v2), answer(true, /Replace imported move/)]);
  await status('History two is available');
  assert.deepEqual(JSON.parse(await stored()), [v1, v2]);
  await Promise.all([upload(draft), answer(true, /disappear from matches/)]);
  await status('hidden from matches');
  assert.deepEqual(JSON.parse(await stored()), [v1, v2, draft]);
  const draft2 = { ...draft, name: 'History draft two' };
  await Promise.all([upload(draft2), answer(true, /Replace imported move/)]);
  await status('History draft two imported');
  assert.deepEqual(JSON.parse(await stored()), [v1, v2, draft, draft2]);
  await page.reload();
  await remove(draft2.name).waitFor();
  await remove(draft2.name).click();
  await status('restored previous imported History draft');
  await remove(draft.name).click();
  await status('restored previous imported History two');
  await remove(v2.name).click();
  await status('restored previous imported History one');
  assert.deepEqual(JSON.parse(await stored()), [v1]);
  await remove(v1.name).click();
  assert.deepEqual(JSON.parse(await stored()), []);
  // Invalid rows in a readable array and unrelated valid imports are never rewritten away.
  const invalid = { id: v1.id, status: 'ready', results: [] };
  const other = { ...v1, id: 'unrelated_move', name: 'Unrelated' };
  await page.evaluate(({ key, rows }) => localStorage.setItem(key, JSON.stringify(rows)), {
    key,
    rows: [invalid, other, null],
  });
  await page.reload();
  await upload(v1);
  await status('History one is available');
  assert.deepEqual(JSON.parse(await stored()), [invalid, other, null, v1]);
  await remove(v1.name).click();
  assert.deepEqual(JSON.parse(await stored()), [invalid, other, null]);
  // Corruption is independently identified on startup, and no write happens without backup plus reset consent.
  const malformed = '{broken raw data';
  await page.evaluate(({ key, malformed }) => localStorage.setItem(key, malformed), { key, malformed });
  await page.reload();
  await status('Saved move imports are unreadable');
  const backUp = page.getByRole('button', { name: 'BACK UP RAW IMPORTS', exact: true });
  const reset = page.getByRole('button', { name: 'RESET IMPORT STORAGE', exact: true });
  assert.equal(await reset.isDisabled(), true);
  await upload(v1);
  await status('This session only: Saved move imports are unreadable');
  assert.equal(await stored(), malformed);
  const [backup] = await Promise.all([page.waitForEvent('download'), backUp.click()]);
  assert.deepEqual(JSON.parse(await readFile(await backup.path(), 'utf8')), { key, raw: malformed });
  await reset.waitFor();
  await Promise.all([reset.click(), answer(false, /Reset unreadable saved imports/)]);
  assert.equal(await stored(), malformed);
  await Promise.all([reset.click(), answer(true, /Reset unreadable saved imports/)]);
  await status('Import storage reset. Current session imports are saved.');
  assert.deepEqual(JSON.parse(await stored()), [v1]);
  await page.reload();
  await remove(v1.name).waitFor();
  assert.equal(await backUp.count(), 0);
  // A storage quota failure is reported distinctly, not mistaken for unreadable storage.
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('test quota', 'QuotaExceededError');
      return original.call(this, name, value);
    };
  }, key);
  await Promise.all([upload(v2), answer(true, /Replace imported move/)]);
  await status('This session only: browser import storage is full.');
  assert.deepEqual(JSON.parse(await stored()), [v1]);
  assert.equal(await backUp.count(), 0);
  console.log(
    'PASS same-status consent, 4-item history, remove/restore/reload, malformed-row preservation, raw backup/reset consent, quota distinction.'
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
