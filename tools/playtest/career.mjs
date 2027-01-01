// The first gym career on a phone: choose a real wrestler, book and finish a singles match, return.
// Exits 1 on a page error, a button off the screen, or a step that never comes.
// Run `pnpm build` first. Needs Google Chrome. Phaser comes from node_modules, not the network.
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { exposePlaytestGame } from './expose-game.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const fixtureId = 'career_test_slam';
const fixtureName = 'Career Test Slam';
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(404);
      res.end();
      return;
    }
    // the test needs the game object, to read the match and to play it faster
    if (file.endsWith('bundle.js')) body = Buffer.from(exposePlaytestGame(body));
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await context.newPage();
page.setDefaultTimeout(40000);

const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 800)));

const phaser = path.join(root, 'node_modules/phaser');
const { version } = JSON.parse(fs.readFileSync(path.join(phaser, 'package.json'), 'utf8'));
await page.route(`https://cdn.jsdelivr.net/npm/phaser@${version}/dist/phaser.min.js`, (route) =>
  route.fulfill({
    path: path.join(phaser, 'dist/phaser.min.js'),
    contentType: 'text/javascript',
    headers: { 'access-control-allow-origin': '*' },
  })
);

/** Buttons the player cannot get to. Inside a box that scrolls, the box has to be on screen instead. */
const offScreen = () =>
  page.evaluate(() => {
    const bad = [];
    for (const button of document.querySelectorAll('button')) {
      if (!button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      let { left, right, top, bottom, width, height } = button.getBoundingClientRect();
      if (!width || !height) continue;
      for (let el = button.parentElement; el && el !== document.body; el = el.parentElement) {
        const style = getComputedStyle(el);
        const tall = el.scrollHeight > el.clientHeight + 1;
        const wide = el.scrollWidth > el.clientWidth + 1;
        const box = el.getBoundingClientRect();
        if (tall && /auto|scroll/.test(style.overflowY)) [top, bottom] = [box.top, box.bottom];
        // only a strip meant to go sideways counts: a tall panel that is also too wide is a fault
        if (wide && !tall && /auto|scroll/.test(style.overflowX)) [left, right] = [box.left, box.right];
      }
      if (left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1) {
        const name = button.id || button.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
        bad.push(`${name} (${Math.round(left)},${Math.round(top)} to ${Math.round(right)},${Math.round(bottom)})`);
      }
    }
    return bad;
  });

let step = 'loading';
let shot = 0;
const picture = (name) =>
  page.screenshot({ path: path.join(shots, `career_${String(shot++).padStart(2, '0')}_${name}.png`) });

async function check(name, keep = true) {
  step = name;
  await page.waitForTimeout(500);
  let bad = await offScreen();
  if (bad.length) {
    await page.waitForTimeout(800); // a panel may still be sliding in
    bad = await offScreen();
  }
  if (keep) await picture(name);
  if (errors.length) throw new Error('page error');
  if (bad.length) throw new Error(`buttons off screen: ${bad.join('; ')}`);
  if (keep) console.log('ok', name);
}

const scene = (key) => page.evaluate((k) => window.__g.scene.isActive(k), key);

/** What a plain player would press next. Never gives up, runs or cheats. */
const choose = (triedTurn, tried, recent) =>
  page.evaluate(
    ({ fixture, triedTurn, tried, recent }) => {
      const battle = window.__g.scene.getScene('BattleScene');
      if (battle.phase !== 'player_menu') return null;
      const open = battle
        .getMenu(battle.aimedAt)
        .filter((e) => !e.locked && e.key !== 'flee' && e.key !== 'escape:tap' && e.tone !== 'dirty')
        .filter((e) => battle.totalTurns !== triedTurn || !tried.includes(e.key));
      const moves = open.filter((e) => e.key.startsWith('move:'));
      const first = (key) => open.find((e) => e.key === key);
      const varied = (key) => (!recent.includes(key) ? first(key) : undefined);
      const pick =
        first('pin') ??
        first('escape:break') ??
        first('cage') ??
        first('get_in') ??
        (!window.__careerFileFrames ? first('move:' + fixture) : undefined) ??
        varied('move:iron_spinebuster') ??
        varied('move:running_lariat') ??
        varied('move:sidewalk_slam') ??
        varied('move:knife_edge_chop') ??
        varied('move:body_kick') ??
        varied('move:quick_jabs') ??
        moves[Math.floor(Math.random() * moves.length)] ??
        first('rest') ??
        open[0];
      return pick ? { key: pick.key, turn: battle.totalTurns } : { exhausted: battle.logText };
    },
    { fixture: fixtureId, triedTurn, tried, recent }
  );

/**
 * Presses a match button the way a finger could: enabled, and nothing on top of it. A pointer click waits on
 * drawn frames, which software rendering can hold up for seconds, so this asks the page instead.
 */
const press = (button) =>
  button.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (el.disabled || !el.contains(top))
      throw new Error(`cannot be pressed: ${top?.outerHTML.slice(0, 120)} is in the way`);
    el.click();
  });

async function uploadMove(fixture) {
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.click('#import-game-move')]);
  await picker.setFiles({
    name: fixture.id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
}

/** A new browser has no owner-approved moves yet. Import a dedicated test fixture as a player would. */
async function importFixture() {
  const source = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/body_slam.json'), 'utf8'));
  const fixture = { ...source, id: fixtureId, name: fixtureName, status: 'ready' };
  const receipt = () =>
    page.waitForFunction(
      (name) => document.querySelector('#game-move-status')?.textContent === name + ' is available in matches.',
      fixtureName
    );
  await uploadMove(fixture);
  await receipt();
  // Replacing an effective Ready by a Draft is intentional only after consent. Test both paths.
  const draft = { ...fixture, status: 'draft', name: fixtureName + ' Draft' };
  const decline = page.waitForEvent('dialog').then((dialog) => dialog.dismiss());
  await Promise.all([uploadMove(draft), decline]);
  await page.waitForFunction(() =>
    document.querySelector('#game-move-status')?.textContent.includes('draft not imported')
  );
  await page.getByRole('button', { name: 'Remove ' + fixtureName, exact: true }).waitFor();
  const accept = page.waitForEvent('dialog').then((dialog) => dialog.accept());
  await Promise.all([uploadMove(draft), accept]);
  await page.waitForFunction(() =>
    document.querySelector('#game-move-status')?.textContent.includes('hidden from matches')
  );
  await page.getByRole('button', { name: 'Remove ' + draft.name, exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelector('#game-move-status')?.textContent.includes('restored previous imported')
  );
  await page.getByRole('button', { name: 'Remove ' + fixtureName, exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#game-move-imports')?.hidden);
  await uploadMove(fixture);
  await receipt();
}

async function playMatch() {
  step = 'match';
  await page.evaluate(
    ({ speed, fixture }) => {
      const battle = window.__g.scene.getScene('BattleScene');
      battle.time.timeScale = speed;
      battle.tweens.timeScale = speed;
      // Observe the actual file poser drawing, not merely a menu entry or generic damage.
      window.__careerFileFrames = 0;
      const model = battle.stage.models;
      const seen = new WeakSet();
      const tick = model.update.bind(model);
      model.update = (delta, camera) => {
        const running = model.now;
        const scene = running?.scene;
        if (running?.o.move.id === fixture && scene?.file && !seen.has(scene)) {
          seen.add(scene);
          const draw = scene.draw.bind(scene);
          scene.draw = (ms) => {
            const frame = draw(ms);
            if (ms > 0 && [frame.a, frame.b, frame.up.a, frame.up.b].every(Number.isFinite))
              window.__careerFileFrames++;
            return frame;
          };
        }
        return tick(delta, camera);
      };
    },
    { speed: 4, fixture: fixtureId }
  );
  const until = Date.now() + 8 * 60 * 1000;
  let turns = 0;
  let selectedFixture = false;
  let triedTurn = -1;
  let tried = [];
  const recent = [];
  while (!(await page.isVisible('#btn-return-dojo'))) {
    if (errors.length) throw new Error('page error');
    if (Date.now() > until) throw new Error(`the match did not end after ${turns} turns`);
    // A settled victory offers optional conduct before the normal result.
    // Choose the honest neutral exit as a player, not an implicit bypass.
    const leave = page.locator('[data-post-match="post_match:leave"]');
    if (await leave.isVisible()) {
      await check('post-bell choices', false);
      await press(leave);
      await page.locator('#btn-return-dojo').waitFor();
      continue;
    }
    const choice = await choose(triedTurn, tried, recent);
    if (!choice) {
      await page.waitForTimeout(200);
      continue;
    }
    if ('exhausted' in choice) throw new Error(`no untried legal choice: ${choice.exhausted}`);
    const { key, turn } = choice;
    if (turn !== triedTurn) {
      if (tried.at(-1)?.startsWith('move:')) recent.push(tried.at(-1));
      if (recent.length > 2) recent.shift();
      triedTurn = turn;
      tried = [];
    }
    await check('match', turns === 0);
    step = `match, turn ${turns + 1}`;
    const button = page.locator(`[data-menu="${key}"]`);
    // the choice may be on a later page of the menu
    // and looking before the menu is drawn would miss that there are more pages
    await page.locator('[data-menu]').first().waitFor();
    for (let pages = 0; pages < 5 && !(await button.isVisible()) && (await page.isVisible('[data-more]')); pages++) {
      await press(page.locator('[data-more]'));
      await check('match menu, next page', false);
    }
    await press(button);
    tried.push(key);
    if (key === 'move:' + fixtureId) selectedFixture = true;
    turns++;
  }
  const frames = await page.evaluate(() => window.__careerFileFrames);
  if (!selectedFixture || !frames)
    throw new Error('the imported Ready fixture was not selected and drawn by the file poser');
  console.log('ok imported file move rendered,', frames, 'frames');
  console.log('ok match played,', turns, 'turns');
}

let failed = false;
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?move-import=1`);
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await check('title');
  step = 'import test move';
  await importFixture();
  await check('imported-ready-move');
  await page.click('#btn-start-new');

  await page.locator('[data-model-id=kojiro-sakamoto]').click();
  await page.waitForSelector('[data-c=start]');
  await check('new-wrestler');
  // The two key bars must be visible before starting, not buried under the fixed Start button.
  const visibleVitals = await page.evaluate(() => {
    const vitals = document.querySelector('.create-vitals');
    const start = document.querySelector('.create-start');
    if (!vitals || !start || !vitals.textContent.includes('Health') || !vitals.textContent.includes('Stamina'))
      return false;
    const box = vitals.getBoundingClientRect();
    return (
      box.top >= 0 &&
      box.bottom <= start.getBoundingClientRect().top &&
      [...vitals.children].every((row) => {
        const r = row.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return row.contains(top);
      })
    );
  });
  if (!visibleVitals) throw new Error('Health and Stamina must be visible above Start My Career');
  await page.click('[data-c=start]');

  await page.waitForSelector('.gym-panel');
  await check('gym-booking');
  const nextChallenger = page.locator('.gym-rival:not(:disabled)');
  if ((await nextChallenger.count()) !== 1) throw new Error('The chapter must offer exactly one next challenger');
  const nextLabel = await nextChallenger.innerText();
  if (!nextLabel.includes('Fight next') || !nextLabel.includes('Favorable'))
    throw new Error('Expected an opening favorable matchup: ' + nextLabel);
  await nextChallenger.click();

  await page.waitForSelector('#btn-ring-bell');
  await check('match-card');
  // the bell rings on its own after a few seconds
  await page.click('#btn-ring-bell', { timeout: 2000 }).catch(() => {});

  await playMatch();
  await check('result');
  await page.click('#btn-return-dojo');

  step = 'back to the gym';
  await page.waitForSelector('.gym-panel');
  await page.waitForTimeout(1000);
  if ((await scene('DojoScene')) || (await scene('BattleScene'))) throw new Error('the booking area did not come back');
  await check('gym-again');
} catch (e) {
  failed = true;
  console.log('FAIL at', step, '-', String(e.message ?? e).slice(0, 1500));
  await picture('failed').catch(() => {});
}
for (const e of errors) console.log('PAGE ERROR', e);
await browser.close();
server.close();
process.exit(failed || errors.length ? 1 : 0);
