// Nobody is moved in one go in a battle royal (#181): a royal where every man knows the Flying Crossbody,
// watched frame by frame on a phone held upright and on its side.
// Run `pnpm build` first: node tools/playtest/jumps.mjs. Needs Google Chrome.
// Exits 1 if a man who was on screen is somewhere else a frame later with nothing carrying him there.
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

const SIZES = { port: [390, 844], land: [844, 390] };
const TURNS = 24;

/** Plays your turns, and notes every man who changes place between two frames without being walked or thrown. */
const watch = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  const last = new Map();
  window.__jumps = [];
  window.__turns = 0;
  window.__crossbodies = 0;
  const all = () => [...scene.players, ...scene.rivals];
  const onScreen = (x) => x > 0 && x < scene.scale.width;
  for (const u of all()) u.moves.push({ name: 'Flying Crossbody' });
  // A run or a fall is many steps of much the same length. A man moved in one go is one long step
  // with next to nothing either side of it, so a long step is held until the frame after it.
  scene.events.on('postupdate', (_, delta) => {
    for (const u of all()) {
      const s = u.sprite;
      if (!s?.visible) {
        last.delete(u.uid);
        continue;
      }
      // his middle, so that a man toppling over about his feet is not taken for one who moved
      const half = u.visibleHeight / 2;
      const [x, y] = [s.x + Math.sin(s.rotation) * half, s.y - Math.cos(s.rotation) * half];
      const was = last.get(u.uid);
      const trail = [
        ...(was?.trail ?? []).slice(-4),
        [
          Math.round(x),
          Math.round(y),
          Math.round(delta),
          Math.round(s.x),
          Math.round(u.homeX),
          u.stance,
          scene.tweens.isTweening(s) ? 'tw' : '-',
          inMove ? 'mv' : '-',
          scene.totalTurns,
          scene.phase[0],
        ],
      ];
      const step = was ? Math.hypot(x - was.x, y - was.y) : 0;
      // the two men in a move are thrown about by it, and on a slow machine in very few frames
      const inMove = Boolean(scene.stage.now && [scene.stage.now.attacker, scene.stage.now.target].includes(u));
      if (was?.held && step < was.held.far / 3) window.__jumps.push(was.held.note);
      let held = null;
      const seen = was && !was.inMove && !inMove && (onScreen(was.x) || onScreen(x));
      if (seen && step >= u.visibleHeight * 0.45 && was.step < step / 3 && !scene.tweens.isTweening(s)) {
        const note =
          `turn ${window.__turns} ${u.name} (${u.team}${u.activeSlot < 0 ? ', spare' : ''}) ` +
          `${Math.round(was.x)},${Math.round(was.y)} to ${Math.round(x)},${Math.round(y)} ` +
          `in ${Math.round(delta)}ms, height ${Math.round(u.visibleHeight)}, ${scene.phase}, "${scene.logText}" ` +
          `uid ${u.uid} slot ${u.activeSlot} n${all().filter((o) => o.uid === u.uid).length} ${JSON.stringify(trail)}`;
        held = { far: step, note };
      }
      last.set(u.uid, { x, y, step, held, inMove, trail });
    }
  });
  let heard = '';
  window.__bot = setInterval(() => {
    if (/crossbody/i.test(scene.logText) && scene.logText !== heard) window.__crossbodies++;
    heard = scene.logText;
    if (scene.phase !== 'player_menu') return;
    const me = scene.getUnit(scene.activeUnitUid);
    me.hp = me.maxHp;
    me.sta = me.maxSta;
    me.momentum = 100;
    me.injury = null;
    const foes = scene.rivals.filter((r) => !r.ko && r.activeSlot >= 0);
    if (!foes.length) return;
    // the crossbody is only offered once a man has been worn down a little
    for (const r of foes) r.hp = r.maxHp * 0.6;
    const open = (r) => scene.getMenu(r.uid).filter((e) => !e.locked);
    const crossbody = (e) => /flying crossbody/i.test(e.label);
    const foe = foes.find((r) => open(r).some(crossbody)) ?? foes[0];
    const menu = open(foe);
    window.__turns++;
    // every sixth turn somebody new comes out of the crowd, after a man has gone over the top
    const out = window.__turns % 6 === 0 && menu.find((e) => e.key === 'throw');
    if (out) foe.hp = 1;
    const pick = out || menu.find(crossbody) || menu.find((e) => e.key.startsWith('move:'));
    if (pick) scene.doMenu(pick.key, foe.uid);
    else scene.doMenu(menu[0].key, foe.uid);
  }, 100);
};

let failed = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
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
    await page.evaluate(() => window.__ui.startCustomMatch(window.__gs.createRoyal()));
    await page.waitForFunction(() => {
      const scene = window.__g.scene.getScene('BattleScene');
      return Boolean(scene?.sys.isActive() && scene.stage && scene.phase === 'intro');
    });
    // the screen settles at the bell, and men are placed rather than walked until it has
    await page.waitForTimeout(2000);
    await page.evaluate(watch);
    await page.evaluate(() => window.__g.scene.getScene('BattleScene').ringBell());
    await page
      .waitForFunction(
        (turns) =>
          window.__turns >= turns || ['victory', 'defeat'].includes(window.__g.scene.getScene('BattleScene').phase),
        TURNS,
        { timeout: 240000, polling: 500 }
      )
      .catch(() => {});
    const seen = await page.evaluate(() => {
      clearInterval(window.__bot);
      const scene = window.__g.scene.getScene('BattleScene');
      return {
        jumps: window.__jumps,
        turns: window.__turns,
        crossbodies: window.__crossbodies,
        out: scene.rivals.filter((r) => r.ko).length,
        phase: scene.phase,
      };
    });
    const ok = seen.jumps.length === 0 && seen.crossbodies > 0 && errors.length === 0;
    if (!ok) failed++;
    console.log(
      `${ok ? 'ok  ' : 'FAIL'} ${size}: ${seen.turns} turns, ${seen.crossbodies} crossbodies, ${seen.out} out, ` +
        `${seen.phase}, ${seen.jumps.length} jumps${errors.length ? ` errors ${errors.join(' | ')}` : ''}`
    );
    for (const jump of seen.jumps.slice(0, 40)) console.log(`jump ${size} ${jump}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${size}: could not run: ${String(e.message ?? e).split('\n')[0]} ${errors.join(' | ')}`);
  }
  await context.close();
}
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
