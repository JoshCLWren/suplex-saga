// The spotter's save on the heavy bag: start a set, never punch, and picture the moment he holds you up.
// Run `pnpm build` first: node tools/playtest/bagsave.mjs. Needs Google Chrome. Phaser comes from node_modules.
// Exits 1 on a page error, if the set starts with no spotter's save to use, or if the save never comes.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const HOOK = 'window.__ui=ui;window.__gs=gameState;window.game = {';
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end();
    if (file.endsWith('bundle.js')) body = body.toString().replace('window.game = {', HOOK);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const phaser = path.join(root, 'node_modules/phaser');
const { version } = JSON.parse(fs.readFileSync(path.join(phaser, 'package.json'), 'utf8'));

const SIZES = { port: [390, 844], land: [844, 390] };

let bad = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 800)));
  await page.route(`https://cdn.jsdelivr.net/npm/phaser@${version}/dist/phaser.min.js`, (route) =>
    route.fulfill({
      path: path.join(phaser, 'dist/phaser.min.js'),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    })
  );
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const gs = window.__gs;
    gs.data.cash = 9999;
    gs.recruitWrestler('bruno');
    gs.data.selectedSpotterId = 'bruno';
    window.__ui.openModal('train', { station: 'heavy_bag' });
  });
  await page.click('#btn-bag-start');
  // with no spotter the set starts at no saves, which would look just like a save already used
  const armed = await page.evaluate(() => window.__ui.bag?.state.savesLeft === 1);
  const saved = await page
    .waitForFunction(
      () => {
        const bag = window.__ui.bag;
        return bag && bag.state.savesLeft === 0 && { breath: Math.round(bag.state.breath), says: bag.words };
      },
      null,
      { polling: 30 }
    )
    .then(
      (handle) => handle.jsonValue(),
      () => null
    );
  await page.screenshot({ path: path.join(shots, `bag_${size}_saved.png`) });
  if (!armed || !saved || errors.length) bad += 1;
  if (!armed) console.log(`${size}: NO SPOTTER, the set started with no save to use`);
  console.log(
    `${size}: ${armed && saved ? `saved, breath back to ${saved.breath}, spotter says "${saved.says}"` : 'NO SAVE'}`
  );
  for (const e of errors) console.log('PAGE ERROR', e);
  await context.close();
}
await browser.close();
server.close();
process.exitCode = bad ? 1 : 0;
