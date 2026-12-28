// TEMPORARY probe for #498: every renamed move on the match menu, at two upright phone sizes.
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

const NAMES = [
  'Forearm Smash',
  'Snap Chop',
  'Snap Dropkick',
  'Spinning Vertical Suplex',
  'Gorilla Press Slam',
  'Sit-Out Tombstone Slam',
  'Military Press Slam',
  'Spinebuster',
  'Spinning Spinebuster',
  'Spike DDT',
  'Swinging Neckbreaker',
  'Running Cutter',
  'Sit-Out Jawbreaker',
  'Hurricanrana',
  'Powerbomb',
  'Sit-Out Powerbomb',
  'Release Powerbomb',
  'Michinoku Driver',
  'Tombstone Piledriver',
  'Dragon Suplex',
  'High-Angle Dragon Suplex',
  'Boston Crab',
  'High-Angle Boston Crab',
  'Cross Armbar',
  'Ankle Lock',
  'Figure-Four Leglock',
  'Crossface',
  'Rolling Crossface',
  'Sleeper Hold',
  'Body Scissors Sleeper',
  'Running Clothesline',
  'Wind-Up Lariat',
  'High Frog Splash',
];
const seen = new Set();
let bad = 0;
for (const [size, [width, height]] of Object.entries({ port: [390, 844], narrow: [360, 640] })) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.sys.isActive());
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__ui.closeModal());
  for (let i = 0; i < NAMES.length; i += 8) {
    const batch = NAMES.slice(i, i + 8);
    await page.evaluate(() => window.game.startMatch('random'));
    await page.waitForFunction(() => {
      const s = window.__g.scene.getScene('BattleScene');
      return s?.sys.isActive() && s.stage && s.phase === 'intro';
    });
    await page.evaluate((names) => {
      const s = window.__g.scene.getScene('BattleScene');
      for (const u of s.players) {
        u.moves = names.map((name) => ({ name }));
        u.signatureName = undefined;
      }
      // the menu only shows what he can do now; unlock every button so each name gets measured
      const real = s.getMenu.bind(s);
      s.getMenu = (id) => real(id).map((m) => ({ ...m, locked: undefined }));
      s.ringBell();
    }, batch);
    await page.waitForFunction(() => window.__g.scene.getScene('BattleScene').phase === 'player_menu');
    for (let turn = 1; turn <= 8; turn++) {
      await page.waitForTimeout(700);
      const rows = await page.evaluate((names) => {
        const out = [];
        for (const el of document.querySelectorAll('button *, button')) {
          const words = [...el.childNodes]
            .filter((n) => n.nodeType === 3)
            .map((n) => n.textContent)
            .join('')
            .trim();
          const hit = names.find((n) => n.toUpperCase() === words.toUpperCase());
          if (!hit || !el.checkVisibility()) continue;
          const b = el.getBoundingClientRect();
          const cut = el.scrollWidth > el.clientWidth + 1 || b.right > innerWidth + 1 || b.left < -1;
          out.push({ name: hit, px: parseFloat(getComputedStyle(el).fontSize), cut });
        }
        return out;
      }, batch);
      for (const r of rows) {
        seen.add(`${size} ${r.name}`);
        if (r.cut) bad++;
        console.log(`${r.cut ? 'CUT ' : 'ok  '} ${size} ${r.name} at ${r.px}px`);
      }
      if (!(await page.locator('[data-more]').count())) break;
      await page.click('[data-more]');
    }
  }
  await context.close();
}
for (const size of ['port', 'narrow'])
  for (const n of NAMES) if (!seen.has(`${size} ${n}`)) console.log(`MISS ${size} ${n}`);
console.log(`cut ${bad}, seen ${seen.size} of ${NAMES.length * 2}`);
await browser.close();
server.close();
