// Checks the five fixes from #522 at 390x844, 844x390 and 1280x800.
// Run `pnpm build` first: node tools/playtest/bugs522.mjs. Needs Google Chrome. Exits 1 on a failure.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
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
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });

const SIZES = { port: [390, 844], land: [844, 390], desk: [1280, 800] };
let failed = 0;
const report = (size, check, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${check}: ${detail}`);
};

for (const [size, [width, height]] of Object.entries(SIZES)) {
  const phone = size !== 'desk';
  const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 400)));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
    await page.click('#btn-start-new');
    await page.click('[data-c=start]');
    await page.waitForFunction(() => window.__g.scene.getScene('DojoScene')?.sys.isActive());
    await page.waitForTimeout(1400);
    await page.evaluate(() => window.__ui.closeModal());
    await page.waitForTimeout(300);

    // 1. Rankings table is visible and its inspect buttons are reachable.
    await page.evaluate(() => window.__ui.openModal('rankings'));
    await page.waitForTimeout(500);
    const table = await page.evaluate(() => {
      const box = document.querySelector('.table-scroll');
      const rows = document.querySelector('.rank-table');
      const hub = document.querySelector('.hub-body');
      if (!box || !rows || !hub) return null;
      box.scrollIntoView({ block: 'start' });
      return { height: box.getBoundingClientRect().height, rows: rows.getBoundingClientRect().height };
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shots}/bugs522_${size}_rankings.png` });
    const beforeInspect = await page.evaluate(() => window.__ui.inspectedStableId);
    const firstInspect = page.locator('.table-scroll [data-inspect-stable]').first();
    const inspectId = await firstInspect.getAttribute('data-inspect-stable');
    await firstInspect.click();
    await page.waitForTimeout(250);
    const afterInspect = await page.evaluate(() => window.__ui.inspectedStableId);
    report(
      size,
      'rankings table',
      Boolean(table && table.height > 100 && table.rows > 100 && afterInspect === inspectId),
      `table box ${table?.height?.toFixed(0)}px, rows ${table?.rows?.toFixed(0)}px, inspect ${beforeInspect} -> ${afterInspect} (clicked ${inspectId})`
    );
    await page.evaluate(() => window.__ui.closeModal());

    // 2. Station labels draw above wrestlers, and 3. no two visible signs overlap.
    for (const room of ['dojo', 'bank', 'grocery']) {
      await page.evaluate((r) => window.game.goToRoom(r), room);
      await page.waitForTimeout(900);
      const signs = await page.evaluate(() => {
        const dojo = window.__g.scene.getScene('DojoScene');
        const wrestlers = [...dojo.rovingWrestlers.map((r) => r.sprite), dojo.player].filter(Boolean);
        const maxWrestler = Math.max(...wrestlers.map((s) => s.depth));
        const boxes = dojo.signs
          .filter((s) => s.text.active && s.text.visible)
          .map((s) => ({
            words: s.words,
            depth: s.text.depth,
            inRoomLayer: Boolean(s.text.parentContainer),
            left: s.text.x - s.text.width / 2,
            right: s.text.x + s.text.width / 2,
            top: s.text.y - s.text.height / 2,
            bottom: s.text.y + s.text.height / 2,
          }));
        const overlaps = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i];
            const b = boxes[j];
            if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
              overlaps.push(`${a.words} / ${b.words}`);
            }
          }
        }
        return { maxWrestler, boxes, overlaps };
      });
      await page.screenshot({ path: `${shots}/bugs522_${size}_${room}.png` });
      const behind = signs.boxes.filter((b) => b.depth <= signs.maxWrestler || b.inRoomLayer);
      report(
        size,
        `${room} labels above wrestlers`,
        behind.length === 0,
        behind.length
          ? behind.map((b) => `${b.words} depth ${b.depth} (wrestler ${signs.maxWrestler})`).join('; ')
          : `${signs.boxes.length} labels at depth ${signs.boxes[0]?.depth}, wrestlers up to ${signs.maxWrestler}`
      );
      report(size, `${room} signs do not overlap`, signs.overlaps.length === 0, signs.overlaps.join('; ') || 'none');
    }

    // 4 and 5. Double-cross popup: two-line name bar is clear of the bubble, and it has a working exit.
    const recruit = (id) =>
      page.evaluate((wid) => {
        const gs = window.__gs;
        gs.data.cash = 9999;
        gs.data.jailedWrestlerIds = [];
        gs.data.jailedRosterIds = [];
        if (gs.data.wrestlers[wid]) gs.data.wrestlers[wid].criminalRecord.inJail = false;
        return gs.recruitWrestler(wid);
      }, id);
    const openDoubleCross = async (id) => {
      await page.evaluate((wid) => {
        window.__gs.data.pendingDoubleCrossId = wid;
        window.__gs.data.pendingBetrayalReason = 'Low loyalty boiled over after the loss!';
        window.__ui.openModal('double_cross');
      }, id);
      await page.waitForTimeout(2600);
    };
    await recruit('troy');
    await openDoubleCross('troy');
    const talk = await page.evaluate(() => {
      const name = document.querySelector('.talk-name')?.getBoundingClientRect();
      const bubble = document.querySelector('.talk-bubble')?.getBoundingClientRect();
      const decline = document.getElementById('btn-decline-double-cross');
      return {
        name: name ? { top: name.top, bottom: name.bottom, height: name.height } : null,
        bubble: bubble ? { top: bubble.top, bottom: bubble.bottom } : null,
        decline: Boolean(decline && decline.checkVisibility()),
        lines: Math.round((name?.height ?? 0) / 24),
      };
    });
    await page.screenshot({ path: `${shots}/bugs522_${size}_double_cross.png` });
    report(
      size,
      'double-cross name bar clears the bubble',
      Boolean(talk.name && talk.bubble && talk.name.bottom <= talk.bubble.top + 1 && talk.name.top >= 0),
      `name ${talk.name?.top.toFixed(0)}..${talk.name?.bottom.toFixed(0)}, bubble starts ${talk.bubble?.top.toFixed(0)}`
    );
    report(size, 'double-cross has a walk-away button', talk.decline, talk.decline ? 'visible' : 'missing');
    await page.click('#btn-decline-double-cross');
    await page.waitForTimeout(400);
    const declined = await page.evaluate(() => ({
      modal: window.__ui.activeModal,
      pending: window.__gs.data.pendingDoubleCrossId,
      roster: window.__gs.data.rosterIds.slice(),
    }));
    report(
      size,
      'walk-away button closes and resolves the popup',
      declined.modal === 'none' && declined.pending === null && !declined.roster.includes('troy'),
      `modal ${declined.modal}, pending ${declined.pending}, roster ${declined.roster.join(',')}`
    );

    await recruit('bruno');
    await openDoubleCross('bruno');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const escaped = await page.evaluate(() => ({
      modal: window.__ui.activeModal,
      pending: window.__gs.data.pendingDoubleCrossId,
      roster: window.__gs.data.rosterIds.slice(),
    }));
    report(
      size,
      'Escape closes and resolves the popup',
      escaped.modal === 'none' && escaped.pending === null && !escaped.roster.includes('bruno'),
      `modal ${escaped.modal}, pending ${escaped.pending}, roster ${escaped.roster.join(',')}`
    );
  } catch (e) {
    failed++;
    console.log(`FAIL ${size}: could not run: ${String(e.message ?? e).split('\n')[0]}`);
    await page.screenshot({ path: `${shots}/bugs522_${size}_fail.png` }).catch(() => {});
  }
  report(size, 'page errors', errors.length === 0, errors.join(' | ') || 'none');
  await context.close();
}
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
