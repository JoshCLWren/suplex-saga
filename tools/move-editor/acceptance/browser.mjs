import { routeLegacyGrappleFixture } from './legacy-grapple-fixture.mjs';
import { checkOutcomeMetadata } from './outcome-metadata.mjs';
import { checkSpanRetention } from './span-form-retention.mjs';
import { checkPropSpans } from './prop-spans.mjs';
import { checkContactSpans } from './contacts.mjs';
import { openMenu, checkWorkspace } from './workspace.mjs';
import { checkStickyDrop } from './sticky-drop.mjs';
import { checkRotationGesture } from './rotation.mjs';
import { checkImportRecovery } from './import-recovery.mjs';
import { checkHistoryOutcomes } from './history-outcomes.mjs';
import { checkBodyDrag } from './body-drag.mjs';
import { checkViewports } from './viewport.mjs';
import { checkDualView } from './dual-view.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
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
  // This acceptance creates synthetic test moves. Never send them to a user's private release inbox.
  await page.route('**/ready-moves/queue', async (route) => {
    const move = route.request().postDataJSON();
    await route.fulfill({ json: { id: move.id, receipt: '0'.repeat(64), created: true }, status: 201 });
  });
  await routeLegacyGrappleFixture(page);
  await page.goto((process.env.EDITOR_URL ?? 'http://127.0.0.1:8001') + '/file-editor');
  await page.waitForSelector('.marker');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const download = async (filename) => {
    const [d] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
    const data = await readFile(await d.path());
    await writeFile(join(folder, filename), data);
    return JSON.parse(data);
  };
  async function ready() {
    await button('Ready').click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('output')].some((o) => o.textContent === 'Ready version saved')
    );
  }
  const start = await download('original.json');
  await openMenu(page, 'pose');
  await page.selectOption('#turn-channel', 'head.turn');
  await page.fill('#turn-degrees', '23');
  await button('Apply turn').click();
  await ready();
  const polished = await download('polished.json');
  assert.notDeepEqual(polished.results, start.results);
  assert.equal(polished.status, 'ready');
  assert.equal(polished.results[0].poses[0].attacker.head.turn, start.results[0].poses[0].attacker.head.turn + 23);
  // Save survives reload; keep previous versions, including the unmodified original.
  await page.reload();
  await page.waitForSelector('.marker');
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]')?.options.length >= 3);
  assert.deepEqual(await download('restored.json'), polished);
  await button('New move').click();
  const dialog = page.getByRole('dialog', { name: 'New move studio' });
  await dialog.getByLabel('New move ID').fill('acceptance_new_slam');
  await dialog.getByLabel('Display name').fill('Acceptance New Slam');
  await dialog.getByLabel('Source move').selectOption('legacy_grapple_ready');
  await button('Create draft').click();
  await dialog.waitFor({ state: 'hidden' });
  // Source already has hit/miss/block. Owner's new move gets its own name and independent edits.
  await openMenu(page, 'pose');
  await page.selectOption('#turn-channel', 'head.turn');
  await page.fill('#turn-degrees', '-21');
  await button('Apply turn').click();
  await ready();
  const created = await download('created.json');
  assert.equal(created.id, 'acceptance_new_slam');
  assert.equal(created.name, 'Acceptance New Slam');
  assert.equal(created.status, 'ready');
  assert.deepEqual(created.results.map((r) => r.id).sort(), ['blocked', 'hit', 'miss']);
  await page.locator('#file').setInputFiles(join(folder, 'created.json'));
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Acceptance New Slam'));
  assert.deepEqual(await download('reimported.json'), created);
  assert(
    await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
    'Desktop viewport should fit without scrolling'
  );
  await checkHistoryOutcomes(page, start);
  await checkRotationGesture(page);
  await checkDualView(page, folder);
  await checkViewports(page);
  await checkImportRecovery(page, start, folder);
  await checkBodyDrag(page, download);
  await checkStickyDrop(page, download);
  await checkContactSpans(page, start, download);
  await checkSpanRetention(page, start, download);
  await checkPropSpans(page, start, download);
  await checkOutcomeMetadata(page, start, download);
  await checkWorkspace(page);
  assert.deepEqual(errors, []);
  console.log('PASS editor browser polish, history/reload, create, Ready, export, reimport at 1280×800.');
} finally {
  await browser.close();
}
