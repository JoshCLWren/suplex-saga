// TEMPORARY: measure every menu on a phone held sideways. Not for merge.
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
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
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const phaser = path.join(root, 'node_modules/phaser');
const { version } = JSON.parse(fs.readFileSync(path.join(phaser, 'package.json'), 'utf8'));

const measure = () => {
  const out = { strips: [], off: [], scroll: [], small: [] };
  const name = (el) =>
    el.id
      ? '#' + el.id
      : el.tagName.toLowerCase() + '.' + String(el.className).split(' ').filter(Boolean).slice(0, 2).join('.');
  const all = [...document.body.querySelectorAll('*')].filter(
    (el) => el.tagName !== 'CANVAS' && el.checkVisibility({ checkVisibilityCSS: true })
  );
  for (const el of all) {
    const s = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll|hidden/.test(s.overflowX))
      out.strips.push(`${name(el)} ${el.scrollWidth}/${el.clientWidth}`);
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(s.overflowY))
      out.scroll.push(`${name(el)} ${el.clientHeight}of${el.scrollHeight}`);
    if (b.right > innerWidth + 1 || b.left < -1) {
      let held = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
        if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) held = true;
      if (!held) out.off.push(`${name(el)} ${Math.round(b.left)}..${Math.round(b.right)}`);
    }
    if (el.tagName === 'BUTTON') {
      let { top, bottom } = b;
      let scroller = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
        if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) scroller = true;
      if (!scroller && (top < -1 || bottom > innerHeight + 1))
        out.off.push(`button "${el.textContent.trim().slice(0, 30)}" y ${Math.round(top)}..${Math.round(bottom)}`);
      if (el.scrollWidth > el.clientWidth + 1)
        out.strips.push(`button "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}/${el.clientWidth}`);
    }
  }
  const panel = document.querySelector('.modal-panel');
  if (panel) {
    const p = panel.getBoundingClientRect();
    const head = panel.querySelector('.modal-header')?.getBoundingClientRect().height ?? 0;
    const tabs = panel.querySelector('.hub-tabs');
    out.panel = `${Math.round(p.width)}x${Math.round(p.height)} head ${Math.round(head)}${tabs ? ` tabs ${tabs.scrollWidth}/${tabs.clientWidth}` : ''}`;
  }
  out.strips = [...new Set(out.strips)].slice(0, 12);
  out.off = out.off.slice(0, 8);
  out.scroll = out.scroll.slice(0, 6);
  delete out.small;
  return out;
};

const MENUS = [
  'train:heavy_bag',
  'train:squat_rack',
  'train:ring_drills',
  'matches',
  'rankings',
  'managers',
  'roster',
  'inspector',
  'closet',
  'styles',
  'goals',
  'jail_desk',
  'teller',
  'loan_shark',
  'bank_vault',
  'guard_talk',
  'encounter',
  'infighting',
  'arrested',
  'jail_cellmate',
  'cop_confrontation',
  'double_cross',
];

for (const [w, h] of [
  [844, 390],
  [667, 375],
  [932, 430],
  [390, 844],
]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e.message).slice(0, 200)));
  await page.route(`https://cdn.jsdelivr.net/npm/phaser@${version}/dist/phaser.min.js`, (route) =>
    route.fulfill({
      path: path.join(phaser, 'dist/phaser.min.js'),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    })
  );
  const say = async (label) => console.log(`${w}x${h} ${label} ${JSON.stringify(await page.evaluate(measure))}`);
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
    await say('title');
    await page.click('#btn-start-new');
    await page.waitForSelector('[data-c=start]');
    await page.waitForTimeout(500);
    await say('create');
    await page.click('[data-c=start]');
    await page.waitForSelector('#btn-open-matches');
    await page.waitForTimeout(800);
    await say('map');
    await page.evaluate(() => {
      const d = window.__gs.data;
      d.cash = 99999;
      d.maxRosterSize = 8;
      const ids = Object.keys(d.wrestlers);
      d.rosterIds = [...new Set([...d.rosterIds, ...ids.slice(0, 7)])];
    });
    for (const menu of MENUS) {
      const [kind, station] = menu.split(':');
      const opened = await page.evaluate(
        ([kind, station]) => {
          const gs = window.__gs;
          const ids = gs.data.rosterIds;
          const other = Object.keys(gs.data.wrestlers).find((id) => !ids.includes(id));
          const payload = {};
          try {
            if (station) payload.station = station;
            if (kind === 'inspector') payload.inspectWrestlerId = other;
            if (kind === 'encounter') payload.altercation = gs.buildRoomEncounter(other, null, 'arena', {});
            if (kind === 'infighting')
              payload.infighting = { fighterAId: ids[0], fighterBId: ids[1], isStableInfighting: true };
            if (kind === 'goals') gs.ensureGoalOffer();
            window.__ui.openModal(kind, payload);
            return 'ok';
          } catch (e) {
            return String(e.message).slice(0, 160);
          }
        },
        [kind, station]
      );
      await page.waitForTimeout(450);
      if (opened !== 'ok') console.log(`${w}x${h} ${menu} NOT OPENED ${opened}`);
      else {
        if (!(await page.isVisible('.modal-panel'))) console.log(`${w}x${h} ${menu} no .modal-panel`);
        await say(menu);
      }
      console.log(
        `${w}x${h} EXTRA ${menu} ` +
          JSON.stringify(
            await page.evaluate(() => {
              const out = {};
              const t = document.querySelector('.table-scroll');
              if (t) {
                out.table = `${t.clientHeight}of${t.scrollHeight}`;
                t.style.flexShrink = '1';
                out.tableBefore = `${t.clientHeight}of${t.scrollHeight}`;
                t.style.flexShrink = '';
              }
              const i = document.querySelector('.inspector-body');
              if (i) {
                out.inspector = `${i.clientHeight}of${i.scrollHeight}`;
                const c = document.getElementById('btn-close-modal').getBoundingClientRect();
                out.close = `${Math.round(c.top)}..${Math.round(c.bottom)}`;
              }
              const k = document.querySelector('.talk');
              if (k) {
                const words = k.querySelector('.talk-words');
                out.talk = `answers ${k.querySelectorAll('.talk-answers button').length} words ${words.clientHeight}of${words.scrollHeight}`;
              }
              return out;
            })
          )
      );
      await page.evaluate(() => window.__ui.closeModal());
    }
  } catch (e) {
    console.log(`${w}x${h} FAIL ${String(e.message).slice(0, 400)}`);
  }
  await context.close();
}
await browser.close();
server.close();
