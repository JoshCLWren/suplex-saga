// How hard are the matches? A bot plays whole bouts in the game and says who won and how long it took.
// Run `pnpm build` first: node tools/playtest/odds.mjs [bouts] [mode,mode..]. Needs Google Chrome.
// Nothing is drawn, so bouts run fast; the game's own rules decide them. The bot pins or uses its strongest
// fresh move, rests when tired, and always struggles against a pin. A person will play better or worse.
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
const phaser = path.join(root, 'node_modules/phaser');
const { version } = JSON.parse(fs.readFileSync(path.join(phaser, 'package.json'), 'utf8'));

const COUNT = +(process.argv[2] ?? 12);
const MODES = (process.argv[3] ?? 'exhibition,royal').split(',');
const SPEED = 6;
const BOUT_LIMIT = 150_000;
const BUDGET = 420_000; // start no new bout after this
const started = Date.now();

async function playBout(mode) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 400)));
  await page.route(`https://cdn.jsdelivr.net/npm/phaser@${version}/dist/phaser.min.js`, (route) =>
    route.fulfill({
      path: path.join(phaser, 'dist/phaser.min.js'),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    })
  );
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
    await page.click('#btn-start-new');
    await page.click('[data-c=start]');
    await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.player);
    await page.evaluate((m) => window.game.startMatch(m), mode);
    await page.waitForFunction(() => {
      const s = window.__g.scene.getScene('BattleScene');
      return s?.sys.isActive() && s.stage && s.phase === 'intro';
    });
    await page.evaluate((speed) => {
      window.__g.scene.render = () => {};
      const s = window.__g.scene.getScene('BattleScene');
      s.time.timeScale = speed;
      s.tweens.timeScale = speed;
      const update = s.stage.update.bind(s.stage);
      s.stage.update = (d) => {
        for (let i = 0; i < speed; i++) update(d);
      };
      window.__turns = 0;
      window.__men = s.players.length + s.rivals.length;
      window.__place = 0;
      window.__bot = setInterval(() => {
        // where you finish: one more than the men still in when you go out
        if (!window.__place && s.players.every((p) => p.ko)) window.__place = 1 + s.rivals.filter((r) => !r.ko).length;
        // a tap anywhere is a struggle against a pin or a hold
        if (s.phase !== 'player_menu') return window.dispatchEvent(new PointerEvent('pointerdown'));
        const me = s.getUnit(s.activeUnitUid);
        const foes = s.rivals.filter((r) => !r.ko && r.activeSlot >= 0 && !r.onApron);
        const target = foes.find((r) => r.down) ?? foes[0];
        if (!me || !target) return;
        const open = s.getMenu(target.uid).filter((e) => !e.locked);
        const has = (key) => open.find((e) => e.key === key);
        const recent = s.recentMoves.get(me.uid) ?? [];
        const known = Object.fromEntries(s.knownMoves(me).map((x) => ['move:' + x.id, x]));
        const worth = (e) =>
          known[e.key].rules.power *
          (recent.includes(e.key.slice(5)) ? 0.5 : 1) *
          (known[e.key].rules.leaves && known[e.key].rules.leaves !== 'up' ? 1.25 : 1);
        let pick = (target.down || target.hp / target.maxHp < 0.35) && (has('pin') || has('throw'));
        pick ||= me.climbing && has('cage');
        pick ||= me.sta < me.maxSta * 0.25 && has('rest');
        pick ||= open.filter((e) => known[e.key]).sort((a, b) => worth(b) - worth(a))[0];
        pick ||= has('rest') || open[0];
        if (!pick) return;
        window.__turns++;
        s.doMenu(pick.key, target.uid);
      }, 60);
      s.ringBell();
    }, SPEED);
    const t = Date.now();
    await page
      .waitForFunction(() => ['victory', 'defeat'].includes(window.__g.scene.getScene('BattleScene').phase), null, {
        timeout: BOUT_LIMIT,
        polling: 250,
      })
      .catch(() => {});
    const end = await page.evaluate(() => {
      clearInterval(window.__bot);
      const s = window.__g.scene.getScene('BattleScene');
      const place = s.phase === 'victory' ? 1 : window.__place;
      return { phase: s.phase, turns: window.__turns, men: window.__men, place, finish: s.finishText, log: s.logText };
    });
    return { ...end, seconds: Math.round((Date.now() - t) / 1000), errors };
  } catch (e) {
    return { phase: 'failed', turns: 0, log: String(e).slice(0, 300), errors };
  } finally {
    await context.close();
  }
}

const queue = MODES.flatMap((mode) => Array.from({ length: COUNT }, (_, i) => ({ mode, i }))).sort((a, b) => a.i - b.i);
const results = [];
const worker = async () => {
  for (let job; Date.now() - started < BUDGET && (job = queue.shift());) {
    const r = await playBout(job.mode);
    results.push({ mode: job.mode, ...r });
    console.log(
      `${job.mode} #${job.i + 1}: ${r.phase}, ${r.turns} turns, ${r.men} men, ${r.seconds}s` +
        `${job.mode === 'royal' ? `, you finished ${r.place}` : ''} | ${r.finish || r.log}`
    );
    for (const e of r.errors) console.log('PAGE ERROR', e);
  }
};
await Promise.all([worker(), worker(), worker()]);
await browser.close();
server.close();

const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
for (const mode of MODES) {
  const all = results.filter((r) => r.mode === mode);
  const done = all.filter((r) => r.phase === 'victory' || r.phase === 'defeat');
  const turns = done.map((r) => r.turns);
  console.log(
    `SUMMARY ${mode}: won ${done.filter((r) => r.phase === 'victory').length} of ${done.length} finished (${all.length - done.length} unfinished); ` +
      (turns.length ? `turns ${Math.min(...turns)} to ${Math.max(...turns)}, middle ${middle(turns)}` : 'no turns')
  );
  if (mode === 'royal' && done.length) {
    const places = done.map((r) => r.place);
    console.log(
      `SUMMARY royal places: best ${Math.min(...places)}, middle ${middle(places)}, ` +
        `top three in ${places.filter((p) => p && p <= 3).length} of ${places.length}`
    );
  }
}
process.exitCode = results.some((r) => r.errors.length || r.phase === 'failed') ? 1 : 0;
