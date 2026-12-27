// Old retest 3 (#152): "check the longest hint, banners and top buttons at narrow width. Nothing clips."
// Walks the title, every room and a match on two upright phones and lists text that is cut off.
// Run `pnpm build` first: node tools/playtest/clipping.mjs. Needs Google Chrome. Exits 1 if anything is cut.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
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

/** Text on screen that runs off it, or past a box that hides the rest. A sideways scroller is reachable. */
const cutText = () => {
  const found = [];
  for (const el of document.querySelectorAll('body *')) {
    const words = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!words || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const own = getComputedStyle(el);
    let why = own.overflowX === 'hidden' && el.scrollWidth > el.clientWidth + 1 ? 'ends early' : '';
    let sideways = false;
    for (let p = el.parentElement; p && !why; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (['auto', 'scroll'].includes(style.overflowX) && p.scrollWidth > p.clientWidth + 1) {
        sideways = true;
        break;
      }
      const box = p.getBoundingClientRect();
      if (style.overflowX === 'hidden' && (r.right > box.right + 1 || r.left < box.left - 1)) why = 'past its box';
    }
    if (!why && !sideways && (r.left < -1 || r.right > innerWidth + 1)) why = 'off the screen';
    if (why) found.push(`${why}: <${el.tagName.toLowerCase()} class="${el.className}"> "${words.slice(0, 70)}"`);
  }
  return found;
};

const SIZES = { port: [390, 844], narrow: [360, 640] };
let cut = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  const look = async (where) => {
    await page.waitForTimeout(700);
    const found = await page.evaluate(cutText);
    cut += found.length;
    console.log(`${found.length ? 'CUT ' : 'ok  '} ${size} ${where}${found.length ? `\n  ${found.join('\n  ')}` : ''}`);
  };

  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await look('title');
  await page.click('#btn-start-new');
  await look('new game');
  await page.click('[data-c=start]');
  await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.sys.isActive());
  await page.waitForTimeout(1600);
  await look('first dialogue');
  await page.evaluate(() => window.__ui.closeModal());

  for (const room of ['dojo', 'arena', 'streets', 'jail', 'bank', 'grocery']) {
    await page.evaluate((id) => window.__g.scene.getScene('DojoScene').switchRoom(id), room);
    await page.waitForTimeout(1200);
    await look(`${room}`);
    const spots = await page.evaluate(() =>
      window.__g.scene.getScene('DojoScene').interactables.map((i) => ({ x: i.x, y: i.y, label: i.label }))
    );
    for (const spot of spots) {
      await page.evaluate(({ x, y }) => {
        window.__ui.closeModal();
        window.__g.scene.getScene('DojoScene').player.setPosition(x, y + 40);
      }, spot);
      await look(`${room} beside ${spot.label}`);
    }
  }

  // The longest things the news line can be asked to hold
  await page.evaluate(() => {
    window.__gs.data.recentNews.unshift(`NEXT: ${window.__gs.getNextObjectiveText()}`);
    window.__gs.data.wantedLevel = 3;
    window.__gs.data.cash = 999999;
    window.__ui.newsShownUntil = Date.now() + 60000;
    window.__g.scene.getScene('DojoScene').switchRoom('dojo');
  });
  await look('full top bar and news');

  await page.evaluate(() => window.game.startMatch('random'));
  await page.waitForFunction(() => {
    const s = window.__g.scene.getScene('BattleScene');
    return s?.sys.isActive() && s.stage && s.phase === 'intro';
  });
  await look('match, before the bell');
  await page.evaluate(() => window.__g.scene.getScene('BattleScene').ringBell());
  await page.waitForFunction(() => window.__g.scene.getScene('BattleScene').phase === 'player_menu');
  await look('match menu');
  const pages = await page.locator('.cmd-grid button').count();
  for (let i = 0; i < pages; i++) {
    const button = page.locator('.cmd-grid button').nth(i);
    const label = (await button.innerText()).split('\n')[0];
    if (!/strike|grapple|move|team|more|ring|weapon/i.test(label)) continue;
    await button.click();
    await look(`match menu: ${label}`);
    if (await page.locator('.cmd-back').count()) await page.locator('.cmd-back').click();
    await page.waitForTimeout(400);
  }
  await context.close();
}
await browser.close();
server.close();
process.exitCode = cut ? 1 : 0;
