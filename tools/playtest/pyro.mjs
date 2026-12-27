// Turnbuckle pyro at the start and the end of a match (#141): a real match, won by real menu picks, on a
// phone held upright and on its side. Counts the sparks the camera can actually see, frame by frame.
// Run `pnpm build` first: node tools/playtest/pyro.mjs. Needs Google Chrome.
// Exits 1 if the fountains do not fire, or no spark of the finish is ever on screen.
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

const SIZES = { port: [390, 844], land: [844, 390] };

const introUp = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  return Boolean(scene?.sys.isActive() && scene.stage && scene.phase === 'intro');
};

/** Keeps every fountain the scene makes and, each frame, how many of its sparks are inside the camera. */
const watch = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  window.__sparks = { start: [], finish: [] };
  const add = scene.add.particles.bind(scene.add);
  scene.add.particles = (x, y, key, config) => {
    const emitter = add(x, y, key, config);
    if (key === 'px_spark' && config.duration) {
      const list = window.__sparks[scene.phase === 'ending' ? 'finish' : 'start'];
      list.push({ emitter, x: Math.round(x), born: performance.now(), frames: [] });
    }
    return emitter;
  };
  window.__g.events.on('poststep', () => {
    for (const fountain of [...window.__sparks.start, ...window.__sparks.finish]) {
      const view = scene.cameras.main.worldView;
      if (!fountain.emitter.scene || performance.now() - fountain.born > 2200) continue;
      let alive = 0;
      let seen = 0;
      fountain.emitter.forEachAlive((p) => {
        alive++;
        if (view.contains(fountain.emitter.x + p.x, fountain.emitter.y + p.y)) seen++;
      });
      fountain.frames.push({ alive, seen, zoom: Math.round(scene.cameras.main.zoom * 100) / 100 });
    }
  });
};

/** Per fountain: how many frames it was watched, had sparks, and had sparks inside the camera. */
const summary = () => {
  window.__summary = (fountains) =>
    fountains.map((f) => ({
      x: f.x,
      frames: f.frames.length,
      lit: f.frames.filter((s) => s.alive > 0).length,
      onScreen: f.frames.filter((s) => s.seen > 0).length,
      most: Math.max(0, ...f.frames.map((s) => s.seen)),
      zoom: [...new Set(f.frames.map((s) => s.zoom))].slice(0, 6),
    }));
};

/** Picks from the player's own menu until the match is over: pin a downed man, otherwise the first move. */
const play = (finish) => {
  const scene = window.__g.scene.getScene('BattleScene');
  for (const rival of scene.rivals) rival.hp = 1;
  if (finish === 'tap') {
    // a tap out closes in on the beaten man at once: call the same fall a tap, just before the ending reads it
    const check = scene.checkBattleEnd.bind(scene);
    scene.checkBattleEnd = () => {
      if (scene.lastFall) scene.lastFall.kind = 'tap';
      return check();
    };
  }
  window.__bot = setInterval(() => {
    if (scene.phase !== 'player_menu') return;
    const target = scene.rivals.find((r) => !r.ko && r.activeSlot >= 0);
    const open = scene.getMenu(target.uid).filter((e) => !e.locked);
    const pick =
      (target.down && open.find((e) => e.key === 'pin')) ||
      open.find((e) => e.key.startsWith('move:')) ||
      open.find((e) => e.key === 'rest') ||
      open[0];
    if (pick) scene.doMenu(pick.key, target.uid);
  }, 200);
  scene.ringBell();
};

let failed = 0;
for (const [size, [width, height], finish] of Object.entries(SIZES).flatMap(([size, at]) =>
  ['pin', 'tap'].map((finish) => [size, at, finish])
)) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
    await page.click('#btn-start-new');
    await page.click('[data-c=start]');
    await page.waitForTimeout(300);
    // the pyro a gym match has: the Signature Pyro Entrance, bought from the closet
    await page.evaluate(() => {
      window.__gs.data.purchasedClosetUpgrades.push('pyro_walkout');
    });
    // before the match starts, because its create() fires the opening fountains
    await page.evaluate(watch);
    await page.evaluate(summary);
    await page.evaluate(() => window.game.startMatch('singles'));
    await page.waitForFunction(introUp);
    await page.waitForTimeout(3000);
    await page.evaluate(play, finish);
    await page.waitForFunction(
      () => ['victory', 'defeat'].includes(window.__g.scene.getScene('BattleScene').phase),
      null,
      { timeout: 180000 }
    );
    const sparks = await page.evaluate(() => {
      clearInterval(window.__bot);
      const scene = window.__g.scene.getScene('BattleScene');
      return {
        start: window.__summary(window.__sparks.start),
        finish: window.__summary(window.__sparks.finish),
        phase: scene.phase,
        fall: scene.lastFall?.kind,
        log: scene.logText,
      };
    });
    const seen = (list) => list.length === 2 && list.every((f) => f.onScreen > 0);
    const ok = seen(sparks.start) && seen(sparks.finish) && errors.length === 0;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${finish}: ${JSON.stringify(sparks)} ${errors.join(' | ')}`);
  } catch (e) {
    failed++;
    console.log(
      `FAIL ${size} ${finish}: could not run: ${String(e.message ?? e).split('\n')[0]} ${errors.join(' | ')}`
    );
  }
  await context.close();
}
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
