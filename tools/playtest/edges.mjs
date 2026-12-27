// Team matches at phone sizes: is any man (apron partners included) past a screen edge?
// Run `pnpm build` first: node tools/playtest/edges.mjs. Needs Google Chrome. Exits 1 if anyone is cut off.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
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
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });

const SIZES = { port: [390, 844], narrow: [360, 640], land: [844, 390] };
const MODES = ['tag', 'trios', 'elimination'];
const battle = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  return scene?.sys.isActive() && scene.stage && scene.phase === 'intro';
};

/** Every man's painted outline (not the empty frame around him) as left and right screen pixels. */
const outlines = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  const cam = scene.cameras.main;
  const toScreen = (x) => Math.round((x - cam.worldView.x) * cam.zoom + cam.x);
  const men = [...scene.players, ...scene.rivals].filter((u) => u.sprite.visible && u.activeSlot >= 0);
  return men.map((u) => {
    const { frame, flipX } = u.sprite;
    const canvas = document.createElement('canvas');
    const w = (canvas.width = frame.cutWidth);
    const h = (canvas.height = frame.cutHeight);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
    const alpha = ctx.getImageData(0, 0, w, h).data;
    let first = w;
    let last = -1;
    for (let x = 0; x < w; x++)
      for (let y = 0; y < h; y++)
        if (alpha[(y * w + x) * 4 + 3] > 60) {
          first = Math.min(first, x);
          last = x;
          break;
        }
    let from = first / w;
    let to = (last + 1) / w;
    if (flipX) [from, to] = [1 - to, 1 - from];
    const box = u.sprite.getBounds();
    const left = toScreen(box.x + from * box.width);
    const right = toScreen(box.x + to * box.width);
    const name = `${u.team}${u.onApron ? ' (apron)' : ''}`;
    return { name, left, right, cut: left < 0 || right > window.__g.scale.width };
  });
};

let cut = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  for (const mode of MODES) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
    await page.click('#btn-start-new');
    await page.click('[data-c=start]');
    await page.evaluate((match) => {
      window.__gs.data.cash = 9999;
      for (const id of ['bruno', 'kaito']) window.__gs.recruitWrestler(id);
      window.game.startMatch(match);
    }, mode);
    await page.waitForFunction(battle);
    await page.waitForTimeout(1500);
    const men = await page.evaluate(outlines);
    const out = men.filter((m) => m.cut);
    cut += out.length;
    const spans = men.map((m) => `${m.name} ${m.left}..${m.right}`).join(', ');
    console.log(`${size} ${mode}: ${out.length ? 'CUT OFF' : 'ok'} (screen 0..${width}) ${spans}`);
    await context.close();
  }
}
await browser.close();
server.close();
process.exitCode = cut ? 1 : 0;
