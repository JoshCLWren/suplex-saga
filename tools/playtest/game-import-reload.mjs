// Real game boot/reload, title-screen import and match menu using disposable storage and reference rigs.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, readdir } from 'node:fs/promises';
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
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page
    .context()
    .route('https://cdn.jsdelivr.net/npm/phaser@*/dist/phaser.min.js', (route) =>
      route.fulfill({ path: phaser, contentType: 'text/javascript' })
    );
  await page.context().route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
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

  const root = new URL('../../', import.meta.url);
  const names = (await readdir(new URL('moves/', root)))
    .filter((n) => n.endsWith('.json') && !n.endsWith('.schema.json'))
    .sort();
  const candidates = await Promise.all(
    names.map(async (n) => JSON.parse(await readFile(new URL('moves/' + n, root), 'utf8')))
  );
  // A newly promoted production move is legitimate. Prefer a current bundled Draft.
  const bundled =
    candidates.find((m) => m.id === 'body_slam' && m.status === 'draft') ??
    candidates.find((m) => m.status === 'draft');
  const source = JSON.parse(await readFile(new URL('tests/fixtures/body_slam.json', root), 'utf8'));
  const fixture = {
    ...source,
    id: bundled?.id ?? 'reload_test_slam',
    name: 'Reload Ready Probe',
    status: 'ready',
    rules: {
      ...source.rules,
      stamina: 0,
      momentum: 0,
      foe: ['standing', 'turned_away', 'down'],
      foeHealthMax: 100,
      myStaminaMin: 0,
      power: 6,
    },
  };
  const url = new URL(process.env.GAME_URL ?? 'http://127.0.0.1:8000/index.html');
  url.searchParams.set('move-import', '1');
  const status = (text) =>
    page.waitForFunction((t) => document.querySelector('#game-move-status')?.textContent.includes(t), text);
  async function title() {
    await page.waitForFunction(
      () => {
        const b = document.querySelector('#btn-start-new');
        return b && !b.disabled && !b.textContent.includes('LOADING FAILED');
      },
      {},
      { timeout: 60000 }
    );
  }
  async function upload() {
    await page.locator('#game-move-file').setInputFiles({
      name: fixture.id + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(fixture)),
    });
    await status(fixture.name + ' is available in matches');
  }
  async function menu() {
    await title();
    await page.locator('#btn-start-new').click();
    await page.locator('[data-c=start]').waitFor();
    await page.fill('[data-c=name]', 'Reload tester');
    await page.locator('[data-c=start]').click();
    await page.locator('#btn-open-matches').click();
    await page.locator('[data-quick-fight="1v1"]').click();
    await page
      .locator('#btn-ring-bell')
      .click({ timeout: 2000 })
      .catch(() => {});
    await page.locator('[data-menu]').first().waitFor({ timeout: 60000 });
    const all = new Map();
    const more = page.locator('[data-more]');
    const keys = () =>
      page
        .locator('[data-menu]')
        .evaluateAll((els) =>
          els.map((e) => [e.getAttribute('data-menu'), { text: e.textContent, enabled: !e.disabled }])
        );
    for (const [k, v] of await keys()) all.set(k, v);
    if (await more.isVisible()) {
      const pages = Number((await more.textContent()).match(/Page \d+ of (\d+)/)?.[1]);
      assert.ok(Number.isInteger(pages) && pages > 1);
      for (let i = 1; i < pages; i++) {
        const previous = await more.textContent();
        await more.click();
        await page.waitForFunction((text) => document.querySelector('[data-more]')?.textContent !== text, previous);
        for (const [k, v] of await keys()) all.set(k, v);
      }
    }
    return all;
  }
  await page.goto(url.href);
  await title();
  await upload();
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('suplex.move-imports.v1'))), [fixture]);
  await page.reload();
  await page.getByRole('button', { name: 'Remove ' + fixture.name, exact: true }).waitFor();
  const afterReload = await menu();
  const entry = afterReload.get('move:' + fixture.id);
  assert.ok(entry?.enabled, 'the imported Ready must be an enabled match menu entry after fresh boot');
  assert.match(entry.text, /Reload Ready Probe/i);
  await page.reload();
  await title();
  await page.getByRole('button', { name: 'Remove ' + fixture.name, exact: true }).click();
  await status(bundled ? 'restored bundled ' + bundled.name + ' (draft)' : 'Removed ' + fixture.name);
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('suplex.move-imports.v1'))), []);
  const afterRemoval = await menu();
  assert.equal(
    afterRemoval.has('move:' + fixture.id),
    false,
    'removing last import must hide the bundled Draft (or absent ID)'
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS fresh game boot replays the stored Ready into actual enabled 1v1 menu; removal restores ' +
      (bundled ? 'bundled Draft' : 'absent ID') +
      ' and hides it.'
  );
} finally {
  await browser.close();
}
