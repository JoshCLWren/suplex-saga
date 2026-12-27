// The browser half of the old "retest all nine reported fixes" list (#152), on a phone held upright.
// Run `pnpm build` first: node tools/playtest/retests.mjs. Needs Google Chrome. Exits 1 if a check fails.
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

let failed = 0;
const report = (check, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${check}: ${detail}`);
};

const ready = "!document.getElementById('btn-start-new').disabled";
const inWorld = () => window.__g.scene.getScene('DojoScene')?.sys.isActive();

/** A new game on an upright phone, standing in the dojo. */
async function newGame() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => report('page error', false, String(e.stack).slice(0, 400)));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(ready);
  await page.click('#btn-start-new');
  await page.click('[data-c=start]');
  await page.waitForFunction(inWorld);
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__ui.closeModal());
  return page;
}

async function check(name, run) {
  try {
    await run();
  } catch (e) {
    report(name, false, `could not run: ${String(e.message ?? e).split('\n')[0]}`);
  }
}

await check('1 leave for the streets with a man coming', async () => {
  const page = await newGame();
  const set = await page.evaluate(() => {
    const dojo = window.__g.scene.getScene('DojoScene');
    const door = dojo.interactables.find((i) => i.kind === 'door' && i.targetRoom === 'streets');
    dojo.player.setPosition(door.x, door.y - 130);
    const man = dojo.rovingWrestlers[0];
    if (man) {
      man.sprite.setPosition(door.x + 50, door.y - 150);
      man.isAlly = false;
      man.hostileTo = 'player';
    }
    window.__rooms = [];
    const go = dojo.switchRoom.bind(dojo);
    dojo.switchRoom = (room) => {
      window.__rooms.push(room);
      go(room);
    };
    return Boolean(man);
  });
  await page.keyboard.down('s');
  await page.waitForFunction('window.__rooms.length > 0', null, { timeout: 30000 });
  await page.keyboard.up('s');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ rooms: window.__rooms.join(','), modal: window.__ui.activeModal }));
  report(
    '1 leave for the streets with a man coming',
    set && after.rooms === 'streets' && after.modal === 'none',
    `man coming ${set}, rooms entered "${after.rooms}", dialogue "${after.modal}"`
  );
  await page.context().close();
});

await check('4 a made wrestler survives a reload', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(ready);
  await page.click('#btn-start-new');
  await page.click('[data-c=look]'); // randomize
  await page.fill('[data-c=name]', 'Retest Hammer');
  await page.fill('[data-c=stable]', 'The Retesters');
  await page.click('[data-type=Giant]');
  await page.click('[data-c=edit]');
  await page.locator('.create-stage canvas').click(); // change one part
  await page.waitForTimeout(300);
  await page.evaluate(() =>
    [...document.querySelectorAll('.look-editor button')].find((b) => /done|save|close/i.test(b.textContent)).click()
  );
  await page.click('[data-c=start]');
  await page.waitForFunction(inWorld);
  const read = () => {
    const d = window.__gs.data;
    const w = window.__gs.getLeadWrestler();
    return JSON.stringify([w.name, w.archetype, d.stableName, w.appearance]);
  };
  const before = await page.evaluate(read);
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(ready);
  await page.click('#btn-continue');
  await page.waitForFunction(inWorld);
  const after = await page.evaluate(read);
  report(
    '4 a made wrestler survives a reload',
    before === after && before.includes('Retest Hammer') && before.includes('The Retesters'),
    before === after ? before : `before ${before} after ${after}`
  );
  await context.close();
});

await check('5 starting health, dojo and first bout', async () => {
  const page = await newGame();
  const dojo = await page.evaluate(() => {
    const d = window.__g.scene.getScene('DojoScene');
    return { hp: d.playerHp, max: d.playerMaxHp, id: window.__gs.getLeadWrestler().id };
  });
  await page.evaluate(() => window.game.startMatch('random'));
  await page.waitForFunction(() => {
    const s = window.__g.scene.getScene('BattleScene');
    return s?.sys.isActive() && s.players?.length;
  });
  const bout = await page.evaluate(() => {
    const u = window.__g.scene.getScene('BattleScene').players[0];
    return { hp: u.hp, max: u.maxHp, name: u.name };
  });
  report(
    '5 starting health, dojo and first bout',
    dojo.max === bout.max && bout.hp === bout.max,
    `dojo ${dojo.hp}/${dojo.max}, bout ${bout.name} ${bout.hp}/${bout.max}`
  );
  await page.context().close();
});

await check('8 a card he cannot pay for', async () => {
  const page = await newGame();
  await page.evaluate(() => {
    window.__gs.data.cash = 110;
    window.__ui.openModal('matches');
  });
  const card = page.locator('[data-special=hardcore]');
  await card.waitFor({ state: 'attached' });
  const shown = await card.evaluate((b) => ({ disabled: b.disabled, text: b.textContent.replace(/\s+/g, ' ').trim() }));
  await card.evaluate((b) => b.click());
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({
    cash: window.__gs.data.cash,
    booked: Boolean(window.__g.scene.getScene('BattleScene')?.sys.isActive()),
  }));
  report(
    '8 a card he cannot pay for',
    shown.disabled && after.cash === 110 && !after.booked,
    `"${shown.text}", cash after a press $${after.cash}, match started ${after.booked}`
  );
  await page.context().close();
});

await check('9 walk away from a clash', async () => {
  const page = await newGame();
  await page.evaluate(() => window.__g.scene.getScene('DojoScene').switchRoom('streets'));
  await page.waitForTimeout(2000);
  const who = await page.evaluate(() => {
    const dojo = window.__g.scene.getScene('DojoScene');
    const man = dojo.rovingWrestlers.find((r) => !r.isAlly && !r.isJailed && !r.isFan && !r.knockedOut);
    man.sprite.setPosition(dojo.player.x + 50, dojo.player.y);
    man.hostileTo = 'player';
    dojo.talkToNearest();
    return man.wrestlerId;
  });
  await page.click('#btn-enc-walk');
  await page.waitForTimeout(8000);
  const at = () => {
    const d = window.__g.scene.getScene('DojoScene');
    return { x: d.player.x, y: d.player.y, modal: window.__ui.activeModal };
  };
  const stood = await page.evaluate(at);
  await page.keyboard.down('a');
  await page.waitForTimeout(3000);
  await page.keyboard.up('a');
  const moved = await page.evaluate(at);
  report(
    '9 walk away from a clash',
    stood.modal === 'none' && moved.modal === 'none' && moved.x < stood.x - 5,
    `with ${who}: dialogue after 8s "${stood.modal}", walked ${Math.round(stood.x - moved.x)} to the left`
  );
  await page.context().close();
});

/** Each man's painted outline, and whether a menu or bar lies over any part of his box. */
const bodies = (uids) => {
  const scene = window.__g.scene.getScene('BattleScene');
  const cam = scene.cameras.main;
  const canvasBox = window.__g.canvas.getBoundingClientRect();
  const px = canvasBox.width / window.__g.scale.width;
  const py = canvasBox.height / window.__g.scale.height;
  return uids.map((uid) => {
    const u = scene.getUnit(uid);
    const b = u.sprite.getBounds();
    const left = canvasBox.left + ((b.left - cam.worldView.x) * cam.zoom + cam.x) * px;
    const right = canvasBox.left + ((b.right - cam.worldView.x) * cam.zoom + cam.x) * px;
    const top = canvasBox.top + ((b.top - cam.worldView.y) * cam.zoom + cam.y) * py;
    const bottom = canvasBox.top + ((b.bottom - cam.worldView.y) * cam.zoom + cam.y) * py;
    // The middle of the frame, where the man himself is painted
    const x = (left + right) / 2;
    const y = top + (bottom - top) * 0.75;
    const over = document.elementFromPoint(x, y);
    return {
      name: u.name,
      x: Math.round(x),
      y: Math.round(y),
      over: over?.tagName === 'CANVAS' ? '' : `${over?.tagName}.${over?.className}`,
      inside: x > 0 && x < innerWidth && y > 0 && y < innerHeight,
    };
  });
};

await check('2 pin the largest man, upright', async () => {
  const page = await newGame();
  const start = async (turn) => {
    await page.evaluate((n) => {
      const list = window.__gs.data.rivalStables;
      for (let i = 0; i < n; i++) list.push(list.shift());
      window.__g.scene.stop('BattleScene');
      window.game.startMatch('random');
    }, turn);
    await page.waitForFunction(() => {
      const s = window.__g.scene.getScene('BattleScene');
      return s?.sys.isActive() && s.stage && s.phase === 'intro' && s.rivals[0]?.sprite;
    });
    return page.evaluate(() => window.__g.scene.getScene('BattleScene').rivals[0].visibleHeight);
  };
  // Book each stable once and keep the tallest man seen
  let tallest = 0;
  let order = [];
  const stables = await page.evaluate(() => window.__gs.data.rivalStables.length);
  for (let i = 0; i < stables; i++) {
    const height = await start(i ? 1 : 0);
    const ids = await page.evaluate(() => window.__gs.data.rivalStables.map((s) => s.id));
    if (height > tallest) {
      tallest = height;
      order = ids;
    }
  }
  await page.evaluate((ids) => {
    const list = window.__gs.data.rivalStables;
    list.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }, order);
  await start(0);
  await page.evaluate(() => window.__g.scene.getScene('BattleScene').ringBell());
  await page.waitForFunction(() => window.__g.scene.getScene('BattleScene').phase === 'player_menu');
  const uids = await page.evaluate(() => {
    const s = window.__g.scene.getScene('BattleScene');
    const me = s.getUnit(s.activeUnitUid);
    const foe = s.rivals.find((r) => r.activeSlot >= 0);
    foe.stance = 'down';
    foe.down = true;
    foe.hp = 1;
    me.sta = me.maxSta;
    s.doMenu('pin', foe.uid);
    return [me.uid, foe.uid];
  });
  await page.waitForFunction(() => /^ONE!/.test(window.__g.scene.getScene('BattleScene').logText));
  const men = await page.evaluate(bodies, uids);
  const count = await page.evaluate(() => {
    const s = window.__g.scene.getScene('BattleScene');
    const words = window.__g.canvas.parentElement.ownerDocument.body.innerText;
    return { log: s.logText, onScreen: words.includes(s.logText) };
  });
  report(
    '2 pin the largest man, upright',
    men.every((m) => m.inside && !m.over),
    `tallest ${Math.round(tallest)}: ${men.map((m) => `${m.name} at ${m.x},${m.y}${m.over ? ` under ${m.over}` : ''}`).join('; ')}; count "${count.log}" written in the page ${count.onScreen}`
  );
  await page.context().close();
});

await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
