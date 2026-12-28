// Screenshots for #508 review: ringside picture position at 3 sizes x 4 states.
// Run `pnpm build` first: node shots-508.mjs
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = '/mnt/extra/josh/code/suplex-saga-508';
const outDir = path.join(root, 'docs/evidence/508');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const HOOK = 'window.__g=game;window.__gs=gameState;window.game = {';
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end();
    if (file.endsWith('bundle.js')) body = body.toString().replace('window.game = {', HOOK);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const port = server.address().port;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });

const SIZES = { land: [844, 390], port: [390, 844], desk: [1280, 800] };

for (const [sizeName, [width, height]] of Object.entries(SIZES)) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: sizeName !== 'desk', hasTouch: sizeName !== 'desk' });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 300)));

  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForTimeout(500);

  // Start a singles match
  await page.evaluate(() => window.game.startMatch('singles'));
  await page.waitForFunction(() => {
    const s = window.__g.scene.getScene('BattleScene');
    return s?.sys.isActive() && s.stage && s.phase === 'intro';
  });
  await page.waitForTimeout(2000); // let intro finish

  const shot = async (label) => {
    await page.screenshot({ path: path.join(outDir, `${sizeName}-${label}.png`) });
    console.log(`saved ${sizeName}-${label}.png`);
  };

  // State 1: both in
  await shot('both-in');

  // State 2: rival out (one out)
  await page.evaluate(() => {
    const s = window.__g.scene.getScene('BattleScene');
    const rival = s.rivals.find((r) => r.activeSlot >= 0 && !r.ko);
    if (rival) {
      s.outside.add(rival.uid);
      s.layoutArena();
    }
  });
  await page.waitForTimeout(500);
  await shot('one-out');

  // State 3: both out
  await page.evaluate(() => {
    const s = window.__g.scene.getScene('BattleScene');
    const player = s.players.find((p) => p.activeSlot >= 0 && !p.ko);
    if (player) {
      s.outside.add(player.uid);
      s.layoutArena();
    }
  });
  await page.waitForTimeout(500);
  await shot('both-out');

  // State 4: back in
  await page.evaluate(() => {
    const s = window.__g.scene.getScene('BattleScene');
    s.outside.clear();
    s.layoutArena();
  });
  await page.waitForTimeout(500);
  await shot('back-in');

  await context.close();
}

await browser.close();
server.close();
console.log('done');
