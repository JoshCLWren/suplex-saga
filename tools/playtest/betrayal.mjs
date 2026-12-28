// The talk screen of a man walking out on the stable, upright and sideways, with the longest note it can carry.
// Run `pnpm build` first: node tools/playtest/betrayal.mjs. Needs Google Chrome. Phaser comes from node_modules.
// Exits 1 on a page error, if the screen does not open by itself or if the answer button cannot be reached.
// Says how much of the screen needs scrolling.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const HOOK = 'window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {';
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

const SIZES = { port: [390, 844], land: [844, 390], desk: [1280, 800] };

/** Where the screen's parts are, and how far the words scroll. */
const look = () => {
  const words = document.querySelector('.talk-words');
  const button = document.getElementById('btn-accept-double-cross');
  words.scrollTop = 0;
  const talk = document.querySelector('.talk').getBoundingClientRect();
  const hidden = Math.max(0, words.scrollHeight - words.clientHeight);
  button.scrollIntoView({ block: 'nearest' });
  const box = button.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  const reach = box.top >= -1 && box.bottom <= innerHeight + 1 && box.left >= -1 && box.right <= innerWidth + 1;
  words.scrollTop = 0;
  return {
    hidden,
    reach: reach && button.contains(hit),
    offTop: Math.round(Math.min(0, talk.top)),
    note: document.querySelector('.talk-note').innerText,
  };
};

let bad = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const phone = size !== 'desk';
  const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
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
  await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.player);
  // the worst case: a broken promise, and every partner leaving with him if you lose
  await page.evaluate(() => {
    const data = window.__gs.data;
    const partners = ['w_09', 'w_12', 'w_15'].filter((id) => data.wrestlers[id] && id !== data.rosterIds[0]);
    data.rosterIds = [data.rosterIds[0], ...partners];
    for (const id of partners) data.wrestlers[id].loyalty = 20;
    data.pendingBetrayalReason =
      'You broke your promise to Krypton Rhinoceros. You swore: Defeat Krypton Rhinoceros directly in a match (target must participate!). You ran out of matches.';
    data.pendingDoubleCrossId = partners[0];
  });
  const opened = () =>
    page.waitForSelector('#btn-accept-double-cross', { timeout: 30000 }).then(
      () => true,
      () => false
    );
  if (!(await opened())) {
    // a failure; say what stood in the way, then clear it so the screen can still be pictured
    bad += 1;
    console.log(
      `${size}: the talk screen did not open by itself:`,
      await page.evaluate(() => ({
        screen: window.__gs.screen,
        modal: window.__ui.activeModal,
        inBattle: !!window.__ui.battleSnap,
        pending: window.__gs.data.pendingDoubleCrossId,
        inJail: window.__gs.data.inJail,
      }))
    );
    await page.evaluate(() => {
      window.__ui.closeModal();
      window.__ui.tryOpenPendingDoubleCross();
    });
    await page.waitForSelector('#btn-accept-double-cross');
  }
  await page.waitForTimeout(6000); // his line types itself out
  const seen = await page.evaluate(look);
  await page.screenshot({ path: path.join(shots, `betrayal_${size}.png`) });
  if (seen.hidden > 1) {
    await page.evaluate(() => (document.querySelector('.talk-words').scrollTop = 1e6));
    await page.screenshot({ path: path.join(shots, `betrayal_${size}_scrolled.png`) });
  }
  if (!seen.reach || seen.offTop || errors.length) bad += 1;
  console.log(
    `${size}: button ${seen.reach ? 'reachable' : 'NOT REACHABLE'}, ${seen.hidden}px of words below the fold, top ${seen.offTop}`
  );
  console.log(seen.note);
  for (const e of errors) console.log('PAGE ERROR', e);
  await context.close();
}
await browser.close();
server.close();
process.exitCode = bad ? 1 : 0;
