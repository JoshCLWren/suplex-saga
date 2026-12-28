// Manual full-motion QA for a 3D singles match. Run pnpm build first.
// Optional CHROMIUM_PATH / THREE_PACKAGE_DIR point at the exact pinned local browser/module;
// WIDTH, HEIGHT and EVIDENCE select the device and the capture folder.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '../..');
const width = Number(process.env.WIDTH || 390);
const height = Number(process.env.HEIGHT || 844);
const shots = path.resolve(
  process.env.EVIDENCE || path.join(import.meta.dirname, 'shots', 'phone-' + width + 'x' + height)
);
fs.mkdirSync(shots, { recursive: true });
const frames = path.join(shots, 'motion-frames');
fs.mkdirSync(frames, { recursive: true });

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.css': 'text/css',
};
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end();
    if (file.endsWith('bundle.js'))
      body = Buffer.from(body.toString().replace('window.game = {', 'window.__g=game;window.game = {'));
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const mobile = width <= 900 && height <= 900;
const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
const page = await context.newPage();
page.setDefaultTimeout(40000);
const errors = [];
const failures = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (msg) => {
  if (msg.type() === 'error' && /3D match|WebGL|GLTF|shader|THREE|Unhandled/i.test(msg.text())) errors.push(msg.text());
});
page.on('requestfailed', (request) => failures.push(request.url() + ' ' + request.failure()?.errorText));
const phaser = path.join(root, 'node_modules/phaser');
const { version } = JSON.parse(fs.readFileSync(path.join(phaser, 'package.json'), 'utf8'));
await page.route('https://cdn.jsdelivr.net/npm/phaser@' + version + '/dist/phaser.min.js', (route) =>
  route.fulfill({
    path: path.join(phaser, 'dist/phaser.min.js'),
    contentType: 'text/javascript',
    headers: { 'access-control-allow-origin': '*' },
  })
);
if (process.env.THREE_PACKAGE_DIR) {
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
    const relative = new URL(route.request().url()).pathname.split('three@0.170.0/')[1];
    return route.fulfill({
      path: path.join(process.env.THREE_PACKAGE_DIR, relative),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
}
const tap = (selector, options = {}) =>
  mobile ? page.locator(selector).tap(options) : page.locator(selector).click(options);
const cdp = await context.newCDPSession(page);
const captured = [];
let capture = false;
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  if (capture) {
    const name = 'f' + String(captured.length).padStart(6, '0') + '.jpg';
    fs.writeFileSync(path.join(frames, name), Buffer.from(data, 'base64'));
    captured.push({ name, time: metadata.timestamp || Date.now() / 1000 });
  }
  void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
let shot = 0;
const picture = (name) =>
  page.screenshot({ path: path.join(shots, String(shot++).padStart(3, '0') + '-' + name + '.png') });
const log = (x) => {
  console.log(x);
  fs.appendFileSync(path.join(shots, 'match.log'), x + '\n');
};

const choose = () =>
  page.evaluate((throwTest) => {
    const b = window.__g.scene.getScene('BattleScene');
    if (b.phase !== 'player_menu') return null;
    const entries = b
      .getMenu(b.aimedAt)
      .filter((e) => !e.locked && e.key !== 'flee' && e.key !== 'escape:tap' && e.tone !== 'dirty');
    const first = (key) => entries.find((e) => e.key === key);
    const moves = entries.filter((e) => e.key.startsWith('move:'));
    if (throwTest && (window.__throwAttempts ?? 0) < 2 && first('out_throw') && b.totalTurns >= 2 && !b.outside.size) {
      window.__throwAttempts = (window.__throwAttempts ?? 0) + 1;
      return 'out_throw';
    }
    return (
      first('pin') ||
      first('escape:break') ||
      first('get_in') ||
      moves[Math.floor(Math.random() * moves.length)] ||
      first('rest') ||
      entries[0]
    )?.key;
  }, process.env.THROW_TEST === '1');

let failed = false;
let turns = 0;
let probe;
try {
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
  await page.waitForFunction("!document.getElementById('btn-start-new').disabled");
  await tap('#btn-start-new');
  await page.waitForSelector('[data-c=start]');
  await page.fill('[data-c=name]', 'Phone Tester');
  await page.fill('[data-c=stable]', 'Small Screens');
  await tap('[data-type=Giant]');
  await tap('[data-c=start]');
  await page.waitForSelector('#btn-open-matches');
  await tap('#btn-open-matches');
  await page.waitForSelector('[data-quick-fight="1v1"]');
  await tap('[data-quick-fight="1v1"]');
  await page.waitForSelector('#btn-ring-bell');
  capture = true;
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 70,
    everyNthFrame: 1,
    maxWidth: width,
    maxHeight: height,
  });
  await tap('#btn-ring-bell', { timeout: 3000 }).catch(() => {});
  await page.waitForFunction(
    () => {
      const b = window.__g.scene.getScene('BattleScene');
      return b.match3d && !b.match3dLoading && document.querySelector('canvas.match-3d');
    },
    { timeout: 40000 }
  );

  // Observe the actual posed bones on every browser animation frame, rather than only testing the menu.
  await page.evaluate(() => {
    const stats = {
      frames: 0,
      moving: 0,
      changes: 0,
      outside: 0,
      cameraLeak: 0,
      roles: {},
      maxNdc: 0,
      last: '',
      events: [],
    };
    window.__phoneMotion = stats;
    const point = new window.THREE.Vector3();
    const read = () => {
      const b = window.__g.scene.getScene('BattleScene');
      if (!b.sys.isActive() || !b.match3d) return;
      const stage = b.match3d;
      if (b.cameras.main.visible) stats.cameraLeak++;
      stage.camera.updateMatrixWorld();
      let extent = 0;
      const pose = [];
      for (const man of stage.men) {
        for (const bone of man.bones) {
          bone.getWorldPosition(point);
          if (bone.name === 'pelvis' || bone.name === 'Head' || /hand_[lr]/.test(bone.name))
            pose.push(point.x.toFixed(3), point.y.toFixed(3), point.z.toFixed(3));
          point.project(stage.camera);
          extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
        }
      }
      stats.frames++;
      stats.maxNdc = Math.max(stats.maxNdc, extent);
      if (extent > 1.03) stats.outside++;
      if (stage.mode === 'move' || stage.mode === 'presentation') {
        stats.moving++;
        const next = pose.join(',');
        if (next !== stats.last) stats.changes++;
        stats.last = next;
      }
      const key = b.phase + ':' + b.logText;
      if (stats.events.at(-1)?.key !== key) stats.events.push({ key, turns: b.totalTurns });
      const actors = stage.actors;
      if (actors?.referee?.wrapper?.visible) stats.roles.referee = true;
      if (actors?.managers?.some((m) => m?.wrapper?.visible)) stats.roles.managers = true;
      if (actors?.intruder?.wrapper?.visible) stats.roles.runIn = true;
      if (actors?.pinning) stats.roles.pin = true;
      if (stage.men.some((m) => m.outside)) stats.roles.outside = true;
      requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  });

  await picture('3d-ring');
  const until = Date.now() + 8 * 60 * 1000;
  while (!(await page.isVisible('#btn-return-dojo'))) {
    if (errors.length) throw new Error(errors.join('\n').slice(0, 1200));
    if (Date.now() > until) throw new Error('Match timeout after ' + turns + ' turns');
    const key = await choose();
    if (!key) {
      await page.waitForTimeout(180);
      continue;
    }
    const sel = '[data-menu="' + key + '"]';
    const visited = new Set();
    while (!(await page.locator(sel).isVisible()) && (await page.isVisible('[data-more]'))) {
      const current = await page.textContent('[data-more]');
      if (visited.has(current)) break;
      visited.add(current);
      await tap('[data-more]');
    }
    await tap(sel, { timeout: 5000 });
    turns++;
    log('tap ' + turns + ': ' + key);
  }
  await picture('result');
  probe = await page.evaluate(() => window.__phoneMotion);
  if (!probe || probe.frames < 50 || probe.moving < 20 || probe.changes < 10)
    throw new Error('No proven live 3D motion: ' + JSON.stringify(probe));
  if (probe.cameraLeak || probe.outside > 0)
    throw new Error(
      '3D crop or old camera draw: ' +
        JSON.stringify({ outside: probe.outside, maxNdc: probe.maxNdc, cameraLeak: probe.cameraLeak })
    );
  await tap('#btn-return-dojo');
  await page.waitForSelector('#btn-open-matches');
  await picture('back-to-map');
  log(
    'PASS: complete ' +
      width +
      'x' +
      height +
      ' 3D match, ' +
      turns +
      ' tapped turns, ' +
      probe.frames +
      ' inspected animation frames'
  );
} catch (error) {
  failed = true;
  log('FAIL ' + (error.stack || error.message));
  await picture('failure').catch(() => {});
  probe = await page.evaluate(() => window.__phoneMotion).catch(() => undefined);
} finally {
  capture = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  fs.writeFileSync(
    path.join(shots, 'receipt.json'),
    JSON.stringify(
      { width, height, turns, captured: captured.length, failed, errors, requestFailures: failures, probe },
      null,
      2
    )
  );
  // The browser screencast records actual rendered motion, including the HTML menu and the 3D ring.
  if (captured.length > 1) {
    const concat = captured
      .map(
        (frame, i) =>
          "file '" +
          frame.name +
          "'\n" +
          (i < captured.length - 1
            ? 'duration ' + Math.max(0.0167, Math.min(3, captured[i + 1].time - frame.time)) + '\n'
            : '')
      )
      .join('');
    fs.writeFileSync(path.join(frames, 'frames.txt'), concat);
    const video = spawnSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-safe',
        '0',
        '-f',
        'concat',
        '-i',
        'frames.txt',
        '-vf',
        'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        path.join(shots, 'match.mp4'),
      ],
      { cwd: frames, stdio: 'inherit' }
    );
    if (video.status !== 0) log('ffmpeg failed; original motion frames retained');
  }
  await browser.close();
  server.close();
}
process.exit(failed || errors.length ? 1 : 0);
