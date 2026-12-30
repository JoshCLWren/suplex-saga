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
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const doc = JSON.parse(await readFile('tests/fixtures/body_slam.json', 'utf8'));
  doc.id = 'key_metadata_fixture';
  doc.name = 'Key metadata fixture';
  const hit = doc.results[0];
  hit.heldPose = 'apex';
  hit.impact = { pose: 'apex', sound: 'slam' };
  hit.contacts.push({ ...hit.contacts[0], id: 'later', fromPose: 'apex', toPose: 'down' });
  hit.props.push({
    id: 'test_chair',
    item: 'chair',
    who: 'attacker',
    hand: 'left',
    fromPose: 'load',
    toPose: 'apex',
    angles: [{ id: 'apex', points: { forward: 1, up: 0, right: 0 } }],
  });
  const saved = () =>
    page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  await page
    .locator('#file')
    .setInputFiles({ name: doc.id + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await page.waitForFunction(() => document.querySelector('#move').value === 'key_metadata_fixture');
  await saved();
  await page.selectOption('#outcome', 'hit');
  await page.selectOption('#key', 'apex');
  const download = async () => {
    const [d] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON', exact: true }).click(),
    ]);
    return JSON.parse(await readFile(await d.path(), 'utf8'));
  };
  assert.deepEqual(await download(), doc);
  const edit = async (name, ease) => {
    await openMenu(page, 'files');
    const details = page.locator('#step-extra details').filter({ hasText: 'Step name and easing' });
    if ((await details.getAttribute('open')) === null) await details.locator('summary').click();
    const field = page.getByLabel('Step name', { exact: true });
    await field.fill(name);
    await page.getByLabel('Incoming easing', { exact: true }).selectOption(ease);
    await page.getByRole('button', { name: 'Apply step metadata', exact: true }).click();
  };
  const count = () => page.locator('[aria-label="Saved versions"] option').count();
  const initialCount = await count();
  await edit('lift', 'snap');
  assert.match(await page.locator('#status').textContent(), /already has/);
  assert.deepEqual(await download(), doc);
  assert.equal(await count(), initialCount);
  await edit('lift_peak', 'snap');
  await saved();
  assert.equal(await page.locator('#key').inputValue(), 'lift_peak');
  assert.equal(await count(), initialCount + 1);
  const updated = await download();
  const expected = structuredClone(doc);
  const r = expected.results[0];
  r.poses = r.poses.map((p) => (p.id === 'apex' ? { ...p, id: 'lift_peak', ease: 'snap' } : p));
  r.impact.pose = r.heldPose = 'lift_peak';
  for (const span of [...r.contacts, ...r.props]) {
    if (span.fromPose === 'apex') span.fromPose = 'lift_peak';
    if (span.toPose === 'apex') span.toPose = 'lift_peak';
  }
  r.props[0].angles[0].id = 'lift_peak';
  expected.sizeOverrides[0].pose = 'lift_peak';
  assert.deepEqual(updated, expected);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await saved();
  assert.deepEqual(await download(), doc);
  await page.selectOption('#key', 'apex');
  await edit('lift_peak', 'snap');
  await saved();
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', doc.id);
  await page.waitForFunction(() =>
    document.querySelector('#save-state').textContent.includes('Reopened local version')
  );
  await page.selectOption('#key', 'lift_peak');
  assert.deepEqual(await download(), expected);
  await page.setViewportSize({ width: 390, height: 844 });
  await edit('lift_peak', 'steady');
  await saved();
  expected.results[0].poses.find((p) => p.id === 'lift_peak').ease = 'steady';
  assert.deepEqual(await download(), expected);
  console.log(
    'PASS atomic referenced step rename, selected key, invalid-name refusal, one save/Undo, exact reload, mobile easing'
  );
  // A retime rebuilds the timeline. Retain unsent metadata when it still targets the same key.
  await openMenu(page, 'files');
  const metadata = page.locator('#step-extra details').filter({ hasText: 'Step name and easing' });
  if ((await metadata.getAttribute('open')) === null) await metadata.locator('summary').click();
  await page.getByLabel('Step name', { exact: true }).fill('future_peak');
  await page.getByLabel('Incoming easing', { exact: true }).selectOption('slow_down');
  await page.locator('#ticks button').filter({ hasText: 'lift_peak' }).focus();
  await page.keyboard.press('ArrowRight');
  await saved();
  assert.equal(await page.locator('#key').inputValue(), 'lift_peak');
  await openMenu(page, 'files');
  assert.equal(await page.getByLabel('Step name', { exact: true }).inputValue(), 'future_peak');
  assert.equal(await page.getByLabel('Incoming easing', { exact: true }).inputValue(), 'slow_down');
  await page.selectOption('#key', 'stand');
  assert.equal(await page.getByLabel('Incoming easing', { exact: true }).isDisabled(), true);
  console.log('PASS same-key pending fields retained after retime; first step has no incoming easing');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
