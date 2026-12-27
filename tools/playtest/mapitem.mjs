// The map's drink-or-salts button: hurt the captain, then check the button shows whole, can be tapped and heals.
// Run `pnpm build` first: node tools/playtest/mapitem.mjs. Needs Google Chrome. Exits 1 on a problem.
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

const SIZES = { port: [390, 844], land: [844, 390], desk: [1280, 800] };

/** What is wrong with the button's place on screen, and the health and stock beside it. */
const look = () => {
  const dojo = window.__g.scene.getScene('DojoScene');
  const button = document.getElementById('btn-ow-item');
  const state = { hp: Math.round(dojo.playerHp), max: dojo.playerMaxHp, stock: window.__gs.data.inventory };
  if (!button) return { ...state, label: null, problems: ['no button'] };
  const box = button.getBoundingClientRect();
  const problems = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) problems.push('off screen');
  if (button.scrollWidth > button.clientWidth + 1) problems.push('words cut off');
  const corners = [
    [box.left + 4, box.top + 4],
    [box.right - 4, box.top + 4],
    [box.left + 4, box.bottom - 4],
    [box.right - 4, box.bottom - 4],
    [box.left + box.width / 2, box.top + box.height / 2],
  ];
  if (corners.some(([x, y]) => !button.contains(document.elementFromPoint(x, y)))) problems.push('covered');
  const at = [box.left, box.top, box.width, box.height].map(Math.round);
  return { ...state, label: button.innerText, at, problems };
};

let bad = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const phone = size !== 'desk';
  const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.player);
  // one item at a time, so each name gets measured (the longest is the likeliest to be cut off)
  for (const item of ['electrolyte', 'protein_shake', 'smelling_salts']) {
    await page.evaluate((only) => {
      const dojo = window.__g.scene.getScene('DojoScene');
      const stock = window.__gs.data.inventory;
      for (const id of ['electrolyte', 'protein_shake', 'smelling_salts']) stock[id] = id === only ? 2 : 0;
      dojo.playerHp = Math.round(dojo.playerMaxHp * 0.3);
      window.__ui.renderOverworldHUD();
    }, item);
    await page.waitForTimeout(800);
    const before = await page.evaluate(look);
    await page.screenshot({ path: `${shots}/mapitem_${size}_${item}.png` });
    if (before.label) await page.dispatchEvent('#btn-ow-item', 'pointerdown');
    await page.waitForTimeout(400);
    const after = await page.evaluate(look);
    const problems = [...before.problems, ...(after.hp > before.hp ? [] : ['did not heal'])];
    bad += problems.length;
    console.log(
      `${size} ${item}: ${problems.join(', ') || 'ok'} | "${before.label}" at ${before.at} | health ${before.hp} -> ${after.hp} of ${after.max}`
    );
  }
  await context.close();
}
await browser.close();
server.close();
process.exitCode = bad ? 1 : 0;
