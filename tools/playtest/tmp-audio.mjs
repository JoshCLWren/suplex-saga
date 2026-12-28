// TEMPORARY probe for #164: which music files are fetched when, and whether fight music plays in a match.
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
      body = body.toString().replace('window.game = {', 'window.__g=game;window.__ui=ui;window.game = {');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => r.url().includes('bgm_') && console.log(`audio fetched ${r.url().split('/').pop()}`));
await page.addInitScript(() => {
  window.__loops = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.loop) window.__loops.push(`${this.context.state} ${this.buffer.duration.toFixed(3)}s`);
    return start.apply(this, args);
  };
});
const loops = async (what) =>
  console.log(`audio ${what}: music started ${JSON.stringify(await page.evaluate(() => window.__loops))}`);
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await page.waitForTimeout(1500);
console.log('audio title screen reached');
await page.click('#btn-start-new');
await page.click('[data-c=start]');
await page.waitForFunction(
  () => window.__g?.scene.getScene('DojoScene')?.sys.isActive() && window.__g.scene.getScene('DojoScene').player,
  null,
  { timeout: 90000 }
);
await page.evaluate(() => {
  window.__ui.closeModal();
});
await page.waitForTimeout(1500);
await loops('in the gym');
for (const match of [1, 2]) {
  await page.evaluate(() => {
    window.game.startMatch('random');
  });
  await page.waitForFunction(
    () => window.__g.scene.getScene('BattleScene')?.sys.isActive() && window.__g.scene.getScene('BattleScene').stage,
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(2500);
  await loops(`in match ${match}`);
  await page.evaluate(() => {
    window.__g.scene.getScene('BattleScene').returnToDojo();
  });
  await page.waitForFunction(() => window.__g.scene.getScene('DojoScene').sys.isActive(), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await loops(`back from match ${match}`);
}
console.log(`audio errors: ${errors.join(' | ') || 'none'}`);
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
