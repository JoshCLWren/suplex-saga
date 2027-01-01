import { legacyGrappleFixture } from './legacy-grapple-fixture.mjs';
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
  const base = process.env.EDITOR_URL ?? 'http://127.0.0.1:8001';
  await page.goto(base + '/file-editor');
  await page.waitForSelector('.marker');
  const valid = {
    ...(await legacyGrappleFixture()),
    id: 'local_span_history',
    name: 'Local span history',
    status: 'draft',
  };
  const result = valid.results[0];
  const [, from, middle, to] = result.poses;
  result.contacts = [
    {
      id: 'shared',
      hold: 'grip',
      who: 'attacker',
      part: 'left_hand',
      against: { kind: 'mat' },
      fromPose: from.id,
      toPose: to.id,
    },
  ];
  result.props = [
    {
      id: 'shared',
      item: 'chair',
      who: 'attacker',
      hand: 'left',
      fromPose: from.id,
      toPose: to.id,
      angles: [{ id: middle.id, points: { forward: 1, up: 0, right: 0 } }],
    },
  ];
  const importDoc = async (doc) => {
    await page.locator('#file').setInputFiles({
      name: doc.id + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await page.waitForFunction(() => document.querySelector('#file').value === '');
  };
  await importDoc(valid);
  await page.waitForFunction(() => document.querySelector('#move').value === 'local_span_history');
  await page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  const history = page.getByLabel('Saved versions');
  const previousCount = await history.locator('option').count();
  const badContact = structuredClone(valid);
  badContact.results[0].contacts.push({ ...badContact.results[0].contacts[0], part: 'right_hand' });
  const badProp = structuredClone(valid);
  badProp.results[0].props.push({ ...badProp.results[0].props[0], hand: 'right' });
  const badAngle = structuredClone(valid);
  badAngle.results[0].props[0].angles.push({
    ...badAngle.results[0].props[0].angles[0],
    points: { forward: 0, up: 1, right: 0 },
  });
  const outside = structuredClone(valid);
  outside.results[0].props[0].angles[0].id = result.poses[0].id;
  const badRows = [badContact, badProp, badAngle, outside];
  await page.evaluate(async (docs) => {
    const db = await new Promise((resolve, reject) => {
      const q = indexedDB.open('suplex-move-editor-versions', 1);
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('versions', 'readwrite');
      for (const doc of docs) tx.objectStore('versions').add({ doc, time: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, badRows);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', valid.id);
  await page.waitForFunction(
    (n) => document.querySelector('[aria-label="Saved versions"]').options.length === n,
    previousCount + 4
  );
  assert.equal(
    await history.locator('option:disabled').filter({ hasText: 'unsafe' }).count(),
    4,
    'all ambiguous and dangling angle rows must remain preserved but disabled'
  );
  const download = async () => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON', exact: true }).click(),
    ]);
    return JSON.parse(await readFile(await file.path(), 'utf8'));
  };
  assert.deepEqual(await download(), valid, 'older safe draft is recovered without rewriting history');
  for (const option of await history.locator('option:disabled').all()) {
    const revision = await option.getAttribute('value');
    await history.evaluate((el, id) => (el.value = id), revision);
    await page.locator('#status').evaluate((el) => (el.textContent = 'Checking unsafe restore'));
    await openMenu(page, 'files');
    await page.getByRole('button', { name: 'Restore version', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#status').textContent !== 'Checking unsafe restore');
    assert.equal(await history.locator('option').count(), previousCount + 4);
  }
  await page.keyboard.press('Escape');
  await page.locator('#status').evaluate((el) => (el.textContent = 'Checking invalid import'));
  await importDoc(badContact);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('two contacts are called'));
  assert.equal(await history.locator('option').count(), previousCount + 4);
  assert.deepEqual(await download(), valid);
  assert.deepEqual(errors, []);
  console.log(
    'PASS ambiguous span rows remain disabled; older draft reopened, forced Restore and unsafe import refused, history unchanged'
  );
} finally {
  await browser.close();
}
