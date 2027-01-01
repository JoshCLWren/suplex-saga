import { legacyGrappleFixture } from './legacy-grapple-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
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
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.locator('#scene-extra').evaluate((node) => {
    const details = node.closest('details');
    if (details) details.open = true;
  });
  await button('Reference clip').click();
  const side = page.locator('.reference-side');
  const message = side.locator('output').last();
  await message.waitFor();
  await page.waitForFunction(() =>
    document.querySelector('.reference-side output:last-of-type')?.textContent.includes('Drop a GIF')
  );
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEFAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
  const alternate = Buffer.from(gif);
  alternate[23] = 11; // Different frame hold, still valid GIF.
  const attach = (name) =>
    page
      .getByLabel('Attach reference file')
      .setInputFiles({ name, mimeType: 'image/gif', buffer: name === 'second.gif' ? alternate : gif });
  const waitMessage = (text) =>
    page.waitForFunction(
      (s) => document.querySelector('.reference-side output:last-of-type')?.textContent.includes(s),
      text
    );
  const exportRequest = async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), button('Export draft request').click()]);
    return JSON.parse(await readFile(await d.path(), 'utf8'));
  };
  const readState = async (id) =>
    page.evaluate(async (id) => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('suplex-editor-clip-refs', 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const read = (table) =>
        new Promise((resolve, reject) => {
          const r = db.transaction(table).objectStore(table).get(id);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      const [clip, request] = await Promise.all([read('clips'), read('requests')]);
      const result = { clip: { ...clip, bytes: Array.from(new Uint8Array(await clip.bytes.arrayBuffer())) }, request };
      db.close();
      return result;
    }, id);
  await attach('first.gif');
  await waitMessage('first.gif · saved');
  const first = await exportRequest();
  const initial = await readState(first.request.moveId);
  const answer = async (accept, pattern) => {
    const dialog = page.getByRole('dialog', { name: 'Confirm reference change' });
    await dialog.waitFor();
    assert.match(await dialog.locator('p').textContent(), pattern);
    await dialog.getByRole('button', { name: accept ? /Replace/ : 'Keep existing' }).click();
  };
  await Promise.all([answer(false, /Replace.*first.gif/), attach('second.gif')]);
  await waitMessage('Reference kept');
  assert.deepEqual(await readState(first.request.moveId), initial);
  await Promise.all([answer(false, /supersede/i), button('Export draft request').click()]);
  await waitMessage('Draft request kept');
  assert.deepEqual(await readState(first.request.moveId), initial);
  // Cancel a local queue action before any packet leaves the browser.
  let queued = [];
  await page.route('**/clip-drafts/queue', async (route) => {
    queued.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, body: '{}' });
  });
  await Promise.all([answer(false, /supersede/i), button('Queue for local agent').click()]);
  await waitMessage('Draft request kept');
  assert.equal(queued.length, 0);
  assert.deepEqual(await readState(first.request.moveId), initial);
  // A still-current return remains usable after both cancellations.
  const result = (r) => ({
    name: 'returned.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        kind: 'suplex-clip-result',
        requestId: r.requestId,
        clipId: r.clipId,
        move: { ...r.start, status: 'draft' },
      })
    ),
  });
  await page.getByLabel('Returned reference draft').setInputFiles(result(first.request));
  await waitMessage('Imported the returned move');
  await Promise.all([answer(true, /supersede/i), button('Queue for local agent').click()]);
  await waitMessage('Saved to the private local agent inbox');
  assert.equal(queued.length, 1);
  assert.notEqual(queued[0].request.requestId, first.request.requestId);
  await page.getByLabel('Returned reference draft').setInputFiles(result(first.request));
  await waitMessage('does not match');
  // Confirming replacement installs different bytes/identity, leaving old result invalid.
  await Promise.all([answer(true, /Replace.*first.gif/), attach('second.gif')]);
  await waitMessage('second.gif · saved');
  const replacement = await readState(first.request.moveId);
  assert.equal(replacement.clip.name, 'second.gif');
  assert.notEqual(replacement.clip.clipId, first.request.clipId);
  assert.deepEqual(replacement.clip.bytes, Array.from(alternate));
  assert.notDeepEqual(replacement.clip.bytes, initial.clip.bytes);
  await page.getByLabel('Returned reference draft').setInputFiles(result(queued[0].request));
  await waitMessage('does not match');
  const second = await exportRequest();
  const [, third] = await Promise.all([answer(true, /supersede/i), exportRequest()]);
  assert.notEqual(third.request.requestId, second.request.requestId);
  await page.getByLabel('Returned reference draft').setInputFiles(result(second.request));
  await waitMessage('does not match');
  assert.equal(second.request.clipId, replacement.clip.clipId);
  await page.getByLabel('Returned reference draft').setInputFiles(result(third.request));
  await waitMessage('Imported the returned move');
  await page.reload();
  await page.waitForSelector('.marker');
  await page.locator('#scene-extra').evaluate((node) => {
    const details = node.closest('details');
    if (details) details.open = true;
  });
  await button('Reference clip').click();
  await waitMessage('second.gif · saved');
  assert.equal((await readState(first.request.moveId)).request.requestId, third.request.requestId);
  console.log(
    'PASS reference cancel, request cancel/export/queue, accepted replacement, stale rejection, return and reload.'
  );
  // A navigable but rule-broken draft must retain its request identity; only the return needs strict validation.
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  const valid = {
    ...(await (await page.request.get(base + '/moves/top_rope_splash.json')).json()),
    id: 'reference_repair_splash',
    name: 'Reference repair splash',
  };
  await page.locator('#file').setInputFiles({
    name: 'splash.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(valid)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'reference_repair_splash');
  await page.selectOption('#outcome', 'hit');
  await page.locator('#key').selectOption({ index: 0 });
  await page
    .getByRole('group', { name: 'attacker quick poses' })
    .getByRole('button', { name: 'Standing', exact: true })
    .click();
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('output')).some((o) => o.textContent === 'Draft saved')
  );
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page.locator('#scene-extra').evaluate((node) => {
    const details = node.closest('details');
    if (details) details.open = true;
  });
  await button('Reference clip').click();
  await waitMessage('Drop a GIF');
  await attach('first.gif');
  await waitMessage('first.gif · saved');
  const invalidRequest = await exportRequest();
  assert.equal(invalidRequest.request.start.status, 'draft');
  assert.equal(invalidRequest.request.start.results[0].poses[0].attacker.hips.from, 'start');
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('diving move starts'));
  await page.locator('#scene-extra').evaluate((node) => {
    const details = node.closest('details');
    if (details) details.open = true;
  });
  await button('Reference clip').click();
  await waitMessage('first.gif · saved');
  // The active invalid start still triggers the replacement confirmation and can receive a corrected return.
  await Promise.all([answer(false, /supersede/i), button('Export draft request').click()]);
  await waitMessage('Draft request kept');
  assert.equal((await readState(valid.id)).request.requestId, invalidRequest.request.requestId);
  await page.getByLabel('Returned reference draft').setInputFiles(result(invalidRequest.request));
  await waitMessage('diving move starts');
  const correction = { ...invalidRequest.request, start: { ...valid, status: 'draft' } };
  await page.getByLabel('Returned reference draft').setInputFiles(result(correction));
  await waitMessage('Imported the returned move');
  // A picker event during an outstanding request must clear the file input and explicitly ask to retry.
  let finishQueue;
  const blockedQueue = new Promise((resolve) => {
    finishQueue = resolve;
  });
  let queueReceived;
  const arrived = new Promise((resolve) => {
    queueReceived = resolve;
  });
  await page.unroute('**/clip-drafts/queue');
  await page.route('**/clip-drafts/queue', async (route) => {
    queueReceived();
    await blockedQueue;
    await route.fulfill({ status: 200, body: '{}' });
  });
  await Promise.all([answer(true, /supersede/i), button('Queue for local agent').click(), arrived]);
  const beforeBusy = await readState(valid.id);
  await attach('second.gif');
  await waitMessage('Reference operation in progress. Try again');
  assert.equal(await page.getByLabel('Attach reference file').inputValue(), '');
  await page.getByLabel('Returned reference draft').setInputFiles(result(correction));
  await waitMessage('Reference operation in progress. Try again');
  assert.equal(await page.getByLabel('Returned reference draft').inputValue(), '');
  assert.deepEqual(await readState(valid.id), beforeBusy);
  finishQueue();
  await waitMessage('Saved to the private local agent inbox');
  // Retry the exact same file and confirm replacement now that the operation is complete.
  await Promise.all([answer(true, /Replace.*first.gif/), attach('second.gif')]);
  await waitMessage('second.gif · saved');
  console.log('PASS rule-broken editable start matched, strict return validation, busy picker clear and retry.');

  // An unposed Draft can preview its clip before the agent has created any timeline.
  const posed = {
    ...(await legacyGrappleFixture()),
    id: 'reference_preview_empty',
    name: 'Reference preview empty',
    status: 'draft',
  };
  const empty = { ...posed, results: [], sizeOverrides: [] };
  await page.locator('#file').setInputFiles({
    name: empty.id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(empty)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'reference_preview_empty');
  await waitMessage('Drop a GIF');
  const multi = Buffer.from(
    'R0lGODlhIAAgAPAAAP8AAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACAAAACwAAAAAIAAgAAACHoSPqcvtD6OctNqLs968+w+G4kiW5omm6sq27gubBQAh+QQAEwAAACwAAAAAIAAgAIAAgAAAAAACHoSPqcvtD6OctNqLs968+w+G4kiW5omm6sq27gubBQAh+QQABQAAACwAAAAAIAAgAIAAAP8AAAACHoSPqcvtD6OctNqLs968+w+G4kiW5omm6sq27gubBQA7',
    'base64'
  );
  const upload = (name) =>
    page.getByLabel('Attach reference file').setInputFiles({
      name,
      mimeType: 'image/gif',
      buffer: multi,
    });
  const preview = page.getByLabel('Reference preview frame');
  const time = page.locator('#timeline');
  const waitFrame = (n) =>
    page.waitForFunction(
      (index) =>
        document.querySelector('[aria-label="Reference frame"]')?.textContent.startsWith('Frame ' + index + ' / 3'),
      n
    );
  await upload('multi.gif');
  await waitMessage('multi.gif · saved');
  await preview.waitFor();
  await waitFrame(1);
  const request = await exportRequest();
  assert.deepEqual(request.request.start.results, []);
  const pixels = () => page.locator('.reference-screen canvas').evaluate((el) => el.toDataURL());
  const frame1 = await pixels();
  await button('Next clip frame').click();
  await waitFrame(2);
  assert.notEqual(await pixels(), frame1);
  await preview.focus();
  await page.keyboard.press('End');
  await waitFrame(3);
  await page.waitForTimeout(100);
  assert.equal(await preview.inputValue(), '2');
  assert.equal(await time.inputValue(), '0');
  assert.equal(await time.getAttribute('max'), '0');
  assert.equal(await page.locator('#key option').count(), 0);
  await button('Previous clip frame').click();
  await waitFrame(2);
  await Promise.all([answer(false, /Replace.*multi.gif/), upload('another.gif')]);
  await waitMessage('Reference kept');
  await waitFrame(2);
  assert.equal((await readState(empty.id)).request.requestId, request.request.requestId);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', empty.id);
  await page.locator('#scene-extra').evaluate((node) => {
    const details = node.closest('details');
    if (details) details.open = true;
  });
  await button('Reference clip').click();
  await waitMessage('multi.gif · saved');
  await preview.waitFor();
  await waitFrame(1);
  await preview.focus();
  await page.keyboard.press('End');
  await waitFrame(3);
  await Promise.all([answer(true, /Replace.*multi.gif/), upload('newmulti.gif')]);
  await waitMessage('newmulti.gif · saved');
  await waitFrame(1);
  await preview.waitFor();
  assert.equal(await time.getAttribute('max'), '0');
  const newRequest = await exportRequest();
  assert.deepEqual(newRequest.request.start.results, []);
  await page.getByLabel('Returned reference draft').setInputFiles(result({ ...newRequest.request, start: posed }));
  await waitMessage('Imported the returned move');
  await preview.waitFor({ state: 'hidden' });
  assert(Number(await time.getAttribute('max')) > 0);
  await waitFrame(1);
  await button('Next clip frame').click();
  await waitFrame(2);
  assert(Number(await time.inputValue()) > 0);
  await time.focus();
  await page.keyboard.press('End');
  await waitFrame(3);
  console.log(
    'PASS clip-only preview seek/step, cancel/replace/reload, no invented keys, returned draft joins the actual timeline.'
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
