// Development-only actual match renderer demo for the staged average snap-suplex pilot.
// Run from this branch: pnpm install --frozen-lockfile; node tools/playtest/snap-pair-demo.mjs port
// No production files are written, and no persistent winner or move offering is changed.
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pilot = path.join(root, 'tools/blender/pairs/snap_suplex/preview');
const sizes = { port: [390, 844], land: [844, 390], desk: [1280, 800] };
const size = process.argv[2] ?? 'port';
if (!(size in sizes)) throw new Error('usage: snap-pair-demo.mjs port|land|desk [player|rival|block|all]');
const scenario = process.argv[3] ?? 'all';
const scenarios = scenario === 'all' ? ['player', 'rival', 'block'] : [scenario];
if (scenarios.some((s) => !['player', 'rival', 'block'].includes(s))) throw new Error('unknown scenario');
const [width, height] = sizes[size];
const artifacts = path.join(root, 'tools/playtest/shots');
fs.mkdirSync(artifacts, { recursive: true });

const metadata = JSON.parse(fs.readFileSync(path.join(pilot, 'snap_suplex.json'), 'utf8'));
if (Object.keys(metadata.pairs).join() !== 'average_average') throw new Error('expected average-only preview metadata');
const artifact = path.join(pilot, 'snap_suplex_3d_average.bin');
if (!fs.existsSync(artifact)) throw new Error('missing compiled preview pack');

// Build a separate in-memory entry using the game's existing modules. Never
// edit winners.ts or pair index, and do not use the regular game bundle.
const entry = `
import './src/main';
import { MOVES } from './src/data/moves';
import { PAIR_MOVES } from './src/systems/pairArt';
import { PAINTED_WINS } from './src/data/moves/pairs/winners';
PAIR_MOVES.snap_suplex = { art: 'snap_suplex_3d', data: ${JSON.stringify(metadata)} };
// This flag lives ONLY in this isolated development bundle/browser session.
PAINTED_WINS.add('snap_suplex');
window.__snapDemoMove = MOVES.get('snap_suplex');
`;
const built = await esbuild.build({
  absWorkingDir: root,
  stdin: { contents: entry, resolveDir: root, sourcefile: 'snap-pair-demo-entry.ts', loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  plugins: [
    {
      name: 'phaser-global',
      setup(build) {
        build.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'phaser-global' }));
        build.onLoad({ filter: /.*/, namespace: 'phaser-global' }, () => ({
          contents: 'module.exports = globalThis.Phaser;',
          loader: 'js',
        }));
      },
    },
  ],
});
const original = built.outputFiles[0].text;
if (!original.includes('window.game = {')) throw new Error('main.ts debug hook moved; inspect before previewing');
const bundle = original.replace('window.game = {', 'window.__g=game;window.__gs=gameState;window.game = {');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

const server = http.createServer((request, response) => {
  const url = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (url === '/dist/bundle.js') return response.writeHead(200, { 'content-type': 'text/javascript' }).end(bundle);
  if (url === '/assets/sprites/pairs/snap_suplex_3d_average.bin') {
    return response.writeHead(200, { 'content-type': 'application/octet-stream' }).end(fs.readFileSync(artifact));
  }
  const file = path.resolve(root, '.' + url);
  if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
  fs.readFile(file, (error, bytes) => {
    if (error) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(bytes);
  });
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
  for (const mode of scenarios) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: size !== 'desk',
      hasTouch: size !== 'desk',
    });
    try {
      const page = await context.newPage();
      const errors = [];
      let packLoaded = false;
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (response) => {
        if (response.url().endsWith('/snap_suplex_3d_average.bin') && response.ok()) packLoaded = true;
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
      await page.waitForFunction("!document.getElementById('btn-start-new').disabled", null, { timeout: 40000 });
      await page.click('#btn-start-new');
      await page.click('[data-c=start]');
      await page.waitForTimeout(500);
      await page.evaluate(() => window.game.startMatch('singles'));
      await page.waitForFunction(() => {
        const s = window.__g.scene.getScene('BattleScene');
        return s?.sys.isActive() && s.stage && s.phase === 'intro';
      });
      await page.evaluate(() => window.__g.scene.getScene('BattleScene').ringBell());
      await page.waitForFunction(() => window.__g.scene.getScene('BattleScene').phase === 'player_menu', null, {
        timeout: 120000,
      });
      await page.evaluate((which) => {
        const scene = window.__g.scene.getScene('BattleScene');
        const player = scene.getUnit(scene.activeUnitUid);
        const rival = scene.rivals.find((u) => !u.ko && u.activeSlot >= 0 && !u.onApron);
        if (!player || !rival || !window.__snapDemoMove) throw new Error('demo fighters or snap suplex missing');
        for (const unit of [player, rival]) {
          unit.appearance = { ...unit.appearance, build: 'average', outfit: undefined };
          unit.stance = 'up';
        }
        const [a, d] = which === 'rival' ? [rival, player] : [player, rival];
        // Script the outcome in an actual BattleScene so the same MoveStage,
        // PairPictures, head compositor, mat/camera, and timing run as in play.
        // This is deliberately not a test of the move's damage or menu rules.
        scene.phase = 'animating';
        window.__snapDemo = { seen: [], done: false, impacts: [], error: null };
        const observe = () => {
          const sprite = scene.stage.pictures?.sprite;
          if (sprite?.visible && sprite.texture?.key === 'pair_move' && scene.stage.pictures?.pair) {
            const frame = Number(sprite.frame.name);
            if (!window.__snapDemo.seen.some((entry) => entry.frame === frame)) {
              window.__snapDemo.seen.push({ frame, flipped: sprite.flipX });
            }
          }
          if (!window.__snapDemo.done) requestAnimationFrame(observe);
        };
        requestAnimationFrame(observe);
        scene.stage
          .play({
            attacker: a,
            target: d,
            move: window.__snapDemoMove,
            outcome: which === 'block' ? 'block' : 'land',
            onImpact: (kind) => window.__snapDemo.impacts.push(kind),
          })
          .catch((error) => {
            window.__snapDemo.error = String(error);
          })
          .finally(() => {
            window.__snapDemo.done = true;
          });
      }, mode);
      const shots = new Set();
      for (let i = 0; i < 160; i++) {
        const state = await page.evaluate(() => window.__snapDemo);
        const frame = state.seen.at(-1)?.frame;
        if (frame !== undefined && !shots.has(frame) && !state.done) {
          shots.add(frame);
          await page.screenshot({ path: path.join(artifacts, `snap_pair_${size}_${mode}_${frame}.png`) });
        }
        if (state.done) break;
        await page.waitForTimeout(75);
      }
      const result = await page.evaluate(() => window.__snapDemo);
      const seen = result.seen.map((entry) => entry.frame);
      console.log(size, mode, JSON.stringify({ packLoaded, ...result, errors, screenshots: [...shots] }));
      if (!packLoaded || !result.done || result.error || !seen.length || errors.length) {
        throw new Error('actual preview pack/MoveStage did not complete cleanly; no legacy fallback may count');
      }
      if (result.seen.some((entry) => entry.flipped !== (mode === 'rival'))) throw new Error('wrong direction');
      if (mode === 'block') {
        if (!seen.includes(0) || !seen.includes(1) || seen.some((frame) => frame > 1)) {
          throw new Error('blocked move did not stop after the grab');
        }
      } else if (![0, 4, 6, 7].every((frame) => seen.includes(frame))) {
        throw new Error('did not observe all required preview phases (clinch, inversion, impact, settle)');
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  server.close();
}
