// The cops after a jailbreak (#148): they show up, you can outrun them to the gym, and standing still gets you caught.
// Run `pnpm build` first: node tools/playtest/manhunt.mjs. Needs Google Chrome. Exits 1 if a check fails.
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

const state = () => {
  const dojo = window.__g.scene.getScene('DojoScene');
  return {
    cops: dojo.children.list.filter((o) => o.type === 'Text' && o.text === 'POLICE').length,
    room: dojo.currentRoom,
    inJail: window.__gs.data.inJail,
    manhunt: Boolean(window.__gs.data.manhunt),
  };
};

/** A new game, then a won jailbreak riot, standing in the jail hall. */
async function breakOut() {
  const page = await newGame();
  await page.evaluate(() => {
    const gs = window.__gs;
    const metrics = { totalTurns: 4, totalMoves: 6, crowdHype: 50, remainingHpRatio: 0.9, participatedIds: ['rocco'] };
    gs.applyMatchVictory(gs.createJailbreakRiot(gs.data.jailedWrestlerIds[0], false), metrics);
    window.__g.scene.getScene('DojoScene').switchRoom('jail');
  });
  await page.waitForTimeout(400);
  return page;
}

/** Walks to a door the way a tap does, then uses it. */
async function takeDoor(page, room) {
  await page.evaluate((to) => {
    const dojo = window.__g.scene.getScene('DojoScene');
    const door = dojo.interactables.find((i) => i.kind === 'door' && i.targetRoom === to);
    dojo.moveTarget = { x: door.x, y: door.y };
  }, room);
  try {
    await page.waitForFunction(
      (to) => {
        const dojo = window.__g.scene.getScene('DojoScene');
        return window.__gs.data.inJail || dojo.nearestTarget?.targetRoom === to;
      },
      room,
      { timeout: 30000 }
    );
  } catch (e) {
    const where = await page.evaluate(() => {
      const d = window.__g.scene.getScene('DojoScene');
      return {
        at: [Math.round(d.player.x), Math.round(d.player.y)],
        to: d.moveTarget,
        near: d.nearestTarget?.id ?? null,
        modal: d.modalOpen,
        screen: window.__gs.screen,
        room: d.currentRoom,
        hostile: d.rovingWrestlers.filter((r) => r.hostileTo).length,
      };
    });
    console.log(`     stuck on the way to ${room}: ${JSON.stringify(where)}`);
    throw e;
  }
  await page.evaluate(() => {
    if (!window.__gs.data.inJail) window.__g.scene.getScene('DojoScene').triggerNearestInteract();
  });
  await page.waitForTimeout(100);
}

await check('1 they come after you and you can outrun them', async () => {
  const page = await breakOut();
  const start = await page.evaluate(state);
  report('1 cops after the riot', start.cops === 3 && start.manhunt, JSON.stringify(start));
  await takeDoor(page, 'streets');
  await page.waitForTimeout(100);
  const street = await page.evaluate(state);
  report('1 cops on the street', street.cops === 3 && street.room === 'streets', JSON.stringify(street));
  await takeDoor(page, 'dojo');
  await page.waitForTimeout(400);
  const home = await page.evaluate(state);
  report(
    '1 lost them at the gym',
    home.room === 'dojo' && !home.inJail && !home.manhunt && !home.cops,
    JSON.stringify(home)
  );
  await page.context().close();
});

await check('2 stand still and they take you in', async () => {
  const page = await breakOut();
  await page.waitForFunction(() => window.__gs.data.inJail, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const caught = await page.evaluate(state);
  report('2 caught', caught.room === 'jail' && !caught.manhunt && !caught.cops, JSON.stringify(caught));
  await page.context().close();
});

await browser.close();
server.close();
process.exit(failed ? 1 : 0);
