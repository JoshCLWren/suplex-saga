// TEMPORARY probe for #164: walk every room and play several matches, watching the painted wrestler sheets.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end();
    if (file.endsWith('bundle.js'))
      body = body
        .toString()
        .replace('window.game = {', 'window.__g=game;window.__ui=ui;window.game = {')
        .replace('var SPARE_SHEETS = 8;', `var SPARE_SHEETS = ${spare};`);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
let bad = 0;
let spare = 8;

const look = () => {
  const game = window.__g;
  const broken = [];
  const walk = (list, where) => {
    for (const o of list) {
      const t = o.texture;
      if (t && (t.key === '__MISSING' || !game.textures.exists(t.key) || !t.source?.length || t.source[0].width <= 1))
        broken.push(`${where}:${t.key}`);
      if (Array.isArray(o.list)) walk(o.list, where);
    }
  };
  for (const s of game.scene.scenes) walk(s.children?.list ?? [], s.scene.key);
  let sheets = 0;
  let mb = 0;
  for (const [key, t] of Object.entries(game.textures.list)) {
    const src = t.source[0];
    if (!src?.isCanvas || src.width < 1000) continue;
    sheets++;
    mb += (src.width * src.height * 4) / 1048576;
    window.__ever.add(key);
  }
  return { sheets, mb: Math.round(mb), ever: window.__ever.size, broken };
};

for (const [name, width, height, keep] of [
  ['before', 390, 844, 9999],
  ['port', 390, 844, 8],
  ['land', 844, 390, 8],
]) {
  spare = keep;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && console.log(`${name} ${r.status()} ${r.url()}`));
  page.on('crash', () => console.log(`${name} PAGE CRASHED`));
  page.on('framenavigated', (f) => f === page.mainFrame() && console.log(`${name} navigated ${f.url()}`));
  page.on('close', () => console.log(`${name} page closed, errors ${errors.join(' | ')}`));
  page.on(
    'console',
    (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text())
  );
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForFunction(
    () => window.__g?.scene.getScene('DojoScene')?.sys.isActive() && window.__g.scene.getScene('DojoScene').player,
    null,
    { timeout: 90000 }
  );
  await page.evaluate(() => {
    window.__ui.closeModal();
    window.__ever = new Set();
  });
  const report = async (what) => {
    const r = await page.evaluate(look);
    if (r.broken.length) bad++;
    console.log(
      `${name} ${what}: sheets ${r.sheets} (${r.mb} MB), painted so far ${r.ever}, broken ${r.broken.join(' ') || 'none'}`
    );
  };
  const walk = async (round) => {
    for (const room of ['streets', 'arena', 'bank', 'grocery', 'jail', 'streets', 'dojo']) {
      const ms = await page.evaluate((room) => {
        const t = performance.now();
        window.__g.scene.getScene('DojoScene').switchRoom(room);
        return Math.round(performance.now() - t);
      }, room);
      await page.waitForTimeout(250);
      await report(`round ${round} ${room} ${ms}ms`);
    }
  };
  await walk(1);
  for (let match = 1; match <= 5; match++) {
    await page.evaluate(() => {
      window.game.startMatch('random');
    });
    await page.waitForFunction(
      () => window.__g.scene.getScene('BattleScene')?.sys.isActive() && window.__g.scene.getScene('BattleScene').stage,
      null,
      { timeout: 60000 }
    );
    await page.waitForTimeout(600);
    await report(`match ${match} in the ring`);
    await page.evaluate(() => {
      window.__g.scene.getScene('BattleScene').scene.start('DojoScene');
    });
    await page.waitForFunction(
      () =>
        window.__g.scene.getScene('DojoScene').sys.isActive() &&
        !window.__g.scene.getScene('BattleScene').sys.isActive(),
      null,
      { timeout: 60000 }
    );
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__ui.closeModal());
    await report(`match ${match} back`);
  }
  await walk(2);
  await page.screenshot({ path: `/tmp/sheets-${name}.png` });
  console.log(`${name} errors: ${errors.join(' | ') || 'none'}`);
  if (errors.length) bad++;
  await page.close();
}
await browser.close();
server.close();
process.exit(bad ? 1 : 0);
