// A rival's manager helping his man (#155): each of his four tricks in a real match, on a phone held
// upright and on its side. Then both managers at a cage match (#157). Run `pnpm build` first: node tools/playtest/corners.mjs. Needs Google Chrome.
// Exits 1 if a trick does not happen or the manager is past a screen edge.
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
/** The die that makes Eddie Vane, the first rival stable's manager, pick each trick. */
const TRICKS = {
  knux: { roll: 0.01, says: /slips .* brass knuckles/ },
  distract: { roll: 0.1, says: /distracts the referee/ },
  pep: { roll: 0.2, says: /fires .* up/ },
  trip: { roll: 0.01, says: /while the referee cannot see/ },
};
/** In a cage nothing is illegal, so the die that would turn the referee's back gets a pep talk instead. */
const CAGE_TRICKS = {
  knux: TRICKS.knux,
  pep: TRICKS.pep,
  'no distraction': { roll: TRICKS.distract.roll, says: TRICKS.pep.says },
};
const CASES = [
  ...Object.entries(TRICKS).map(([trick, die]) => ({ trick, ...die, cage: false })),
  ...Object.entries(CAGE_TRICKS).map(([trick, die]) => ({ trick, ...die, cage: true })),
];

/** Every pose of both managers, as the leftmost and rightmost painted screen pixel, and where the wire is. */
const bothCorners = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  const cam = scene.cameras.main;
  const toScreen = (x) => Math.round((x - cam.worldView.x) * cam.zoom + cam.x);
  const graphics = scene.cageGraphics;
  let wire = null;
  const strokeRect = graphics.strokeRect.bind(graphics);
  graphics.strokeRect = (x, y, w, h) => {
    wire = [toScreen(x), toScreen(x + w)];
    return strokeRect(x, y, w, h);
  };
  scene.layoutArena();
  graphics.strokeRect = strokeRect;

  const corners = ['player', 'rival'].map((side) => scene.ringside.at(side));
  const poses = corners.map((corner) => {
    if (!corner?.sprite.visible) return null;
    const standing = corner.sprite.frame.name;
    // twelve poses a man, in the order of the sheet's columns
    const first = ['eddie_vane', 'coach_kowal', 'viper_vance', 'glamour_gus'].indexOf(corner.managerId) * 12;
    const reach = [Infinity, -Infinity];
    for (let step = 0; step < 12; step++) {
      corner.sprite.setFrame(first + step);
      const { frame, flipX } = corner.sprite;
      const canvas = document.createElement('canvas');
      const w = (canvas.width = frame.cutWidth);
      const h = (canvas.height = frame.cutHeight);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
      const alpha = ctx.getImageData(0, 0, w, h).data;
      let from = w;
      let to = -1;
      for (let x = 0; x < w; x++)
        for (let y = 0; y < h; y++)
          if (alpha[(y * w + x) * 4 + 3] > 60) {
            from = Math.min(from, x);
            to = x;
            break;
          }
      const box = corner.sprite.getBounds();
      const left = flipX ? 1 - (to + 1) / w : from / w;
      const right = flipX ? 1 - from / w : (to + 1) / w;
      reach[0] = Math.min(reach[0], toScreen(box.x + left * box.width));
      reach[1] = Math.max(reach[1], toScreen(box.x + right * box.width));
    }
    corner.sprite.setFrame(standing);
    return { id: corner.managerId, at: toScreen(corner.sprite.x), reach };
  });
  return { wire, poses };
};

const introUp = () => {
  const scene = window.__g.scene.getScene('BattleScene');
  return Boolean(scene?.sys.isActive() && scene.stage && scene.phase === 'intro');
};

/** Sets up the rival's turn with the die loaded, and keeps what the match says and shows from then on. */
const rivalTurn = async ({ trick, roll }) => {
  const scene = window.__g.scene.getScene('BattleScene');
  const corner = scene.ringside.at('rival');
  const rival = scene.rivals.find((u) => u.activeSlot >= 0);
  const mine = scene.players.find((u) => u.activeSlot >= 0);
  const home = { x: corner.sprite.x, y: corner.sprite.y };

  const width = () => window.__g.scale.width;
  /** His painted outline (not the empty frame around him) in screen pixels. */
  const span = (step) => {
    if (step !== undefined) corner.sprite.setFrame(step);
    const { frame, flipX } = corner.sprite;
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
    const box = corner.sprite.getBounds();
    const cam = scene.cameras.main;
    const toScreen = (x) => Math.round((x - cam.worldView.x) * cam.zoom + cam.x);
    return [toScreen(box.x + from * box.width), toScreen(box.x + to * box.width)];
  };

  // every pose on his part of the sheet (Eddie's is the first twelve), not only the ones tonight's dice show
  const standing = corner.sprite.frame.name;
  const widest = [width(), 0];
  for (let step = 0; step < 12; step++) {
    const [left, right] = span(step);
    widest[0] = Math.min(widest[0], left);
    widest[1] = Math.max(widest[1], right);
  }
  corner.sprite.setFrame(standing);

  window.__seen = [];
  window.__home = home;
  window.__span = span;
  const emit = scene.emitSnapshot.bind(scene);
  scene.emitSnapshot = () => {
    window.__seen.push({
      says: scene.logText,
      stamina: rival.sta,
      blind: scene.blind,
      spent: scene.knuxSpent.has('rival'),
    });
    emit();
  };

  rival.sta = Math.round(rival.maxSta * 0.4);
  const before = rival.sta;
  // the bell's own timer does nothing once the match is under way
  scene.phase = 'animating';
  scene.totalTurns = 5;
  if (trick === 'trip') scene.outside = new Set([rival.uid, mine.uid]);
  scene.turnQueue = [rival.uid];
  // Load the die for the manager's one roll only: Phaser names its textures with Math.random too
  const at = scene.ringside.at.bind(scene.ringside);
  scene.ringside.at = (side) => {
    scene.ringside.at = at;
    const random = Math.random;
    Math.random = () => {
      Math.random = random;
      return roll;
    };
    return at(side);
  };
  scene.advanceTurn();
  return { manager: corner.managerId, before, shown: corner.sprite.visible, span: span(), widest };
};

let failed = 0;
for (const [size, [width, height]] of Object.entries(SIZES)) {
  for (const { trick, roll, says, cage } of CASES) {
    const name = `${size} ${cage ? 'cage ' : ''}${trick}`;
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
      await page.evaluate((cage) => {
        const stable = window.__gs.data.rivalStables.find((s) => s.managerId === 'eddie_vane');
        if (cage) {
          // the widest man on the sheet in the player's corner, and the cage opponent sent by Eddie's stable
          window.__gs.data.activeManagerId = 'coach_kowal';
          const match = window.__gs.createSteelCageMatch();
          match.rivalStableId = stable.id;
          window.__ui.startCustomMatch(match);
        } else {
          window.__ui.startCustomMatch(window.__gs.createRandomMatchForStable(stable.id, 'singles'));
        }
      }, cage);
      await page.waitForFunction(introUp);
      await page.waitForTimeout(1500);
      const both = cage ? await page.evaluate(bothCorners) : null;
      const start = await page.evaluate(rivalTurn, { trick, roll });
      await page.waitForFunction(
        (pattern) => window.__seen.some((s) => new RegExp(pattern).test(s.says)),
        says.source,
        {
          timeout: 30000,
        }
      );
      const during = await page.evaluate(() => window.__span());
      if (trick === 'trip') {
        await page.waitForFunction(() => {
          const corner = window.__g.scene.getScene('BattleScene').ringside.at('rival');
          return Math.hypot(corner.sprite.x - window.__home.x, corner.sprite.y - window.__home.y) < 2;
        });
      }
      await page.waitForTimeout(2000);
      const seen = await page.evaluate(() => window.__seen);
      const moment = seen.find((s) => says.test(s.says));
      // for the trip, having got back to his spot is the last thing to see (waited for above)
      const effect = {
        knux: moment.spent,
        distract: moment.blind === 'rival',
        pep: moment.stamina > start.before,
        trip: true,
        'no distraction': moment.blind === null && !seen.some((s) => TRICKS.distract.says.test(s.says)),
      }[trick];
      const onScreen = [start.span, during, start.widest].every(([left, right]) => left >= 0 && right <= width);
      const caged = !both || both.poses.every((m) => m && m.reach[0] >= 0 && m.reach[1] <= width);
      const ok = start.shown && effect && onScreen && caged && errors.length === 0;
      if (!ok) failed++;
      console.log(
        `${ok ? 'ok  ' : 'FAIL'} ${name}: "${moment.says}" effect ${effect}, ${start.manager} at ${start.span.join('..')} ` +
          `then ${during.join('..')}, widest pose ${start.widest.join('..')} of 0..${width}` +
          (both
            ? ` wire ${both.wire?.join('..')}, managers ${both.poses.map((m) => (m ? `${m.id} at ${m.at} reaching ${m.reach.join('..')}` : 'missing')).join(', ')}`
            : '') +
          `${errors.length ? ` errors ${errors.join(' | ')}` : ''}`
      );
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}: could not run: ${String(e.message ?? e).split('\n')[0]} ${errors.join(' | ')}`);
    }
    await context.close();
  }
}
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
