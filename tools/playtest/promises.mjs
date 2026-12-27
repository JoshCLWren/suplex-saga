// The stable card of a jailed man with two promises, one against another jailed man: the red notes show whole.
// Run `pnpm build` first: node tools/playtest/promises.mjs. Needs Google Chrome. Exits 1 on a problem.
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

/** What is wrong with each red note on the captain's card, after scrolling it into view. */
const look = () => {
  const notes = [...document.querySelectorAll('.modal-panel .badge-danger')].filter((n) =>
    /PROMISE|LOCKED IN/.test(n.innerText)
  );
  const list = document.querySelector('.hub-body');
  const sideways = list && list.scrollWidth > list.clientWidth + 1;
  return notes.map((note) => {
    note.scrollIntoView({ block: 'center' });
    const box = note.getBoundingClientRect();
    const card = note.closest('.jrpg-card').getBoundingClientRect();
    const problems = [];
    if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) problems.push('off screen');
    if (box.left < card.left || box.right > card.right) problems.push('past the card');
    if (note.scrollWidth > note.clientWidth + 1 || note.scrollHeight > note.clientHeight + 1) problems.push('cut off');
    if (box.height > list.clientHeight) problems.push('taller than the list');
    if (sideways) problems.push('list scrolls sideways');
    const points = [
      [box.left + 4, box.top + 4],
      [box.right - 4, box.top + 4],
      [box.left + 4, box.bottom - 4],
      [box.right - 4, box.bottom - 4],
      [box.left + box.width / 2, box.top + box.height / 2],
    ];
    if (points.some(([x, y]) => !note.contains(document.elementFromPoint(x, y)))) problems.push('covered');
    return {
      problems,
      jailNote: note.innerText.includes('County Jail'),
      size: getComputedStyle(note).fontSize,
      at: [box.left, box.top, box.width, box.height].map(Math.round),
      listHeight: list.clientHeight,
    };
  });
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
  await page.evaluate(() => {
    const data = window.__gs.data;
    const target = 'w_09'; // Krypton Rhinoceros, one of the longest names
    const name = 'Krypton Rhinoceros';
    const promise = (type, criteriaText) => ({
      id: `check_${type}`,
      type,
      requesterId: data.rosterIds[0],
      targetWrestlerId: target,
      targetWrestlerName: name,
      reason: 'screen check',
      criteriaText,
      matchesLeft: 3,
      failureConsequence: 'screen check',
    });
    data.wrestlers[data.rosterIds[0]].promises = [
      promise('revenge', `Defeat ${name} directly in a match (target must participate!).`),
      promise(
        'protect_teammate',
        `Win a match with ${name} participating without letting them get KO'd (or save them from a pin).`
      ),
    ];
    data.jailedWrestlerIds = [target];
    data.jailedRosterIds = [data.rosterIds[0]]; // and the card's own lock note
    window.__ui.openModal('roster');
  });
  await page.waitForSelector('.modal-panel');
  await page.waitForTimeout(800);
  const notes = await page.evaluate(look);
  await page.screenshot({ path: `${shots}/promises_${size}.png` });
  if (notes.length !== 3) {
    bad += 1;
    console.log(`${size}: expected 3 red notes, found ${notes.length}`);
  }
  if (!notes.some((n) => n.jailNote)) {
    bad += 1;
    console.log(`${size}: no jail note`);
  }
  for (const [i, note] of notes.entries()) {
    bad += note.problems.length;
    console.log(
      `${size} note ${i + 1}: ${note.problems.join(', ') || 'ok'} | ${note.jailNote ? 'jail note, ' : ''}${note.size} text at ${note.at} | list height ${note.listHeight}`
    );
  }
  await context.close();
}
await browser.close();
server.close();
process.exitCode = bad ? 1 : 0;
