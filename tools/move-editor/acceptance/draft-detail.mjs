import { openMenu } from './workspace.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const folder = process.argv[2];
assert(folder, 'Provide output folder, e.g. /tmp/editor-acceptance');
await mkdir(folder, { recursive: true });
const api = 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
const threeFolder = dirname(require.resolve('three'));
const loader = await readFile(new URL('./reference-loader.mjs', import.meta.url), 'utf8');
const module = await readFile(join(threeFolder, 'three.module.js'), 'utf8');
const clone = (await readFile(join(threeFolder, '../examples/jsm/utils/SkeletonUtils.js'), 'utf8')).replace(
  /from ['"]three['"]/g,
  "from '" + api + "'"
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    const url = route.request().url();
    const body = url.includes('GLTFLoader')
      ? loader
      : url.includes('DRACOLoader')
        ? 'export class DRACOLoader {setDecoderPath(){return this;}setDecoderConfig(){return this;}}'
        : url.includes('SkeletonUtils')
          ? clone
          : module;
    await route.fulfill({
      body,
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  let queued = 0;
  await page.route('**/ready-moves/queue', async (route) => {
    queued++;
    await route.abort();
  });
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  await page.goto(base + '/file-editor');
  await page.waitForSelector('.marker');
  const draft = {
    ...(await (await page.request.get(base + '/moves/top_rope_splash.json')).json()),
    id: 'local_draft_detail',
    name: 'Local draft detail',
    status: 'draft',
  };
  const pose = draft.results[0].poses[0];
  pose.attacker.hips = { from: 'start', forward: 0, up: 1, right: 0 };
  const draftId = draft.id;
  await page.locator('#file').setInputFiles({
    name: draftId + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(draft)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'local_draft_detail');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', draftId);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page.selectOption('#outcome', draft.results[0].id);
  await page.selectOption('#key', pose.id);
  await openMenu(page, 'pose');
  await page.selectOption('#turn-who', 'attacker');
  await page.fill('#detail-nod', '12');
  await page.fill('#detail-turn', '-5');
  const status = page.locator('#status');
  await status.evaluate((el) => (el.textContent = 'Checking detail'));
  await page.getByRole('button', { name: 'Set gaze', exact: true }).click();
  await page.waitForFunction(() => /Updated|diving move starts/.test(document.querySelector('#status').textContent));
  assert.match(await status.textContent(), /Updated attacker/, 'head edit must not require a fully valid move');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  await page.selectOption('#detail-hand', 'rightHand');
  await page.selectOption('#detail-shape', 'fist');
  await status.evaluate((el) => (el.textContent = 'Checking fingers'));
  await page.getByRole('button', { name: 'Set fingers', exact: true }).click();
  await page.waitForFunction(() => /Updated|diving move starts/.test(document.querySelector('#status').textContent));
  assert.match(await status.textContent(), /Updated attacker/, 'hand edit must not require a fully valid move');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  const saved = await page.evaluate(async (id) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('suplex-move-editor-versions', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const cursor = db.transaction('versions').objectStore('versions').index('move').openCursor(id, 'prev');
        cursor.onsuccess = () => resolve(cursor.result?.value.doc);
        cursor.onerror = () => reject(cursor.error);
      });
    } finally {
      db.close();
    }
  }, draftId);
  assert.deepEqual(saved.results[0].poses[0].attacker.head, { nod: 12, turn: -5 });
  assert.equal(saved.results[0].poses[0].attacker.rightHand.shape, 'fist');
  assert.deepEqual(saved.results[0].poses[0].attacker.hips, pose.attacker.hips);
  assert.equal(saved.status, 'draft');

  await page.keyboard.press('Escape');
  await status.evaluate((el) => (el.textContent = 'Checking Ready'));
  await page.getByRole('button', { name: 'Ready', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  assert.equal(queued, 0, 'invalid Ready must never queue');
  let exports = 0;
  page.on('download', () => exports++);
  await status.evaluate((el) => (el.textContent = 'Checking export'));
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  assert.equal(exports, 0, 'rule-invalid draft must not export');
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', draftId);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page.selectOption('#outcome', draft.results[0].id);
  await page.selectOption('#key', pose.id);
  await openMenu(page, 'pose');
  await page.selectOption('#turn-who', 'attacker');
  await page.selectOption('#detail-hand', 'rightHand');
  assert.equal(await page.locator('#detail-nod').inputValue(), '12');
  assert.equal(await page.locator('#detail-turn').inputValue(), '-5');
  assert.equal(await page.locator('#detail-shape').inputValue(), 'fist');
  assert.deepEqual(errors, []);
  console.log(
    'PASS rule-broken local-only draft: head and fingers changed, saved and reopened; strict Ready/export refused'
  );
} finally {
  await browser.close();
}
