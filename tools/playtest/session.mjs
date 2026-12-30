// A logged play session: node tools/playtest/session.mjs [log file]
// Serves the game on http://127.0.0.1:8000 (PORT overrides), rebuilt from src/ on each page load, and writes
// what happens in it (scenes, menus, every match line, every man's state each turn, money, errors) to the log
// file, so an agent can follow along while the owner plays. Nothing here changes the game or its saves.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { moveBundle } from '../../scripts/move-bundle.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const logFile = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, 'shots', 'session.log'));
fs.mkdirSync(path.dirname(logFile), { recursive: true });
const port = Number(process.env.PORT ?? 8000);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.css': 'text/css',
  '.bin': 'application/octet-stream',
};

const phaserGlobal = {
  name: 'phaser-global',
  setup(build) {
    build.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'phaser-global' }));
    build.onLoad({ filter: /.*/, namespace: 'phaser-global' }, () => ({
      contents: 'module.exports = globalThis.Phaser;',
      loader: 'js',
    }));
  },
};
const ctx = await esbuild.context({
  absWorkingDir: root,
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  sourcemap: 'inline',
  plugins: [phaserGlobal, moveBundle],
  write: false,
  logLevel: 'warning',
});

const stamp = () => new Date().toLocaleTimeString('en-US', { hour12: false, timeZone: 'America/Chicago' });
const write = (line) => fs.appendFileSync(logFile, `${stamp()} ${line}\n`);

// Runs in the page. Reads state through the handles the bundle exposes; never writes to it.
const watcher = () => {
  const send = (lines) => fetch('/log', { method: 'POST', body: lines.join('\n') }).catch(() => {});
  const queue = [];
  const note = (s) => queue.push(s);
  setInterval(() => queue.length && send(queue.splice(0)), 400);
  addEventListener('error', (e) => note(`ERROR ${e.message} @ ${e.filename?.split('/').pop()}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => note(`ERROR (promise) ${e.reason?.stack ?? e.reason}`.slice(0, 600)));
  const err = console.error;
  console.error = (...a) => (note(`console.error ${a.map(String).join(' ')}`.slice(0, 600)), err(...a));

  const pct = (a, b) => Math.round((100 * a) / Math.max(1, b));
  const man = (u, s) =>
    `${u.team === 'player' ? 'P' : 'R'} ${u.name} hp ${u.hp}/${u.maxHp} (${pct(u.hp, u.maxHp)}%) sta ${u.sta}/${u.maxSta} mom ${u.momentum} ${u.stance}` +
    [
      u.ko && 'KO',
      u.onApron && 'apron',
      u.held && 'held',
      u.climbing && 'climbing',
      u.stunned && `stunned${u.stunned}`,
      u.injury,
      s.outside?.has?.(u.uid) && 'OUTSIDE',
      u.activeSlot < 0 && 'bench',
    ]
      .filter(Boolean)
      .map((x) => ' ' + x)
      .join('');
  let last = {};
  const changed = (k, v) => (last[k] === v ? false : ((last[k] = v), true));
  const hooked = new WeakSet();
  setInterval(() => {
    const g = window.__g;
    const gs = window.__gs;
    if (!g) return;
    const active = g.scene
      .getScenes(true)
      .map((s) => s.scene.key)
      .join(',');
    if (changed('scenes', active)) note(`SCENE ${active}`);
    const d = gs?.data;
    if (d) {
      const money = `cash $${d.cash} wins ${d.wins} losses ${d.losses} pop ${d.popularity} face ${d.faceMeter} heel ${d.heelMeter} wanted ${d.wantedLevel}${d.inJail ? ' IN JAIL' : ''}`;
      if (changed('money', money)) note(`STATE ${money}`);
      if (changed('room', d.currentRoom)) note(`ROOM ${d.currentRoom}`);
      if (changed('roster', d.rosterIds?.join(','))) note(`ROSTER ${d.rosterIds?.join(', ')}`);
      const news = d.recentNews?.[0];
      if (news && changed('news', news)) note(`NEWS ${news}`);
    }
    const ui = window.__ui;
    const modal = ui?.activeModal === 'none' ? '' : (ui?.activeModal ?? '');
    if (changed('modal', String(modal))) note(`MODAL ${modal || '(closed)'}`);
    const b = g.scene.getScene('BattleScene');
    if (!b || !b.sys.isActive()) return;
    if (!hooked.has(b)) {
      hooked.add(b);
      last.phase = last.log = undefined;
      note(
        `MATCH ${b.match?.name ?? b.match?.type ?? ''} type=${b.match?.type ?? ''} area=${b.match?.areaMatchType ?? ''} cage=${Boolean(b.match?.isSteelCage)}`,
      );
      const doMenu = b.doMenu.bind(b);
      b.doMenu = (key, uid) => {
        const t = b.getUnit?.(uid);
        note(`CHOSE ${key} on ${t?.name ?? uid}`);
        return doMenu(key, uid);
      };
    }
    if (changed('log', b.logText)) note(`  "${b.logText}"`);
    if (changed('phase', b.phase)) {
      note(`PHASE ${b.phase} turn ${b.totalTurns}`);
      if (b.phase === 'player_menu') {
        for (const u of [...(b.players ?? []), ...(b.rivals ?? [])])
          if (u.activeSlot >= 0 || u.onApron) note(`  ${man(u, b)}`);
        const t = b.rivals?.find((r) => !r.ko && r.activeSlot >= 0);
        if (t)
          note(
            `  MENU ${b
              .getMenu(t.uid)
              .map((e) => e.key + (e.locked ? '(x)' : ''))
              .join(' ')}`,
          );
      }
    }
  }, 120);
  note(`PAGE loaded ${location.href} ${innerWidth}x${innerHeight}`);
};

http
  .createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x');
    if (q.method === 'POST' && url.pathname === '/log') {
      let body = '';
      q.on('data', (c) => (body += c));
      q.on('end', () => {
        for (const line of body.split('\n')) write(line);
        r.writeHead(204).end();
      });
      return;
    }
    const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (name === '/dist/bundle.js') {
      try {
        const out = await ctx.rebuild();
        const js = out.outputFiles[0].text.replace(
          'window.game = {',
          'window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {',
        );
        return r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }).end(js);
      } catch (e) {
        write(`BUILD FAILED ${e.message}`);
        return r.writeHead(500).end(String(e));
      }
    }
    const file = path.join(root, name);
    if (!file.startsWith(root)) return r.writeHead(403).end();
    fs.readFile(file, (e, b) => {
      if (e) return r.writeHead(404).end();
      if (name === '/index.html')
        b = Buffer.from(b.toString().replace('</body>', `<script>(${watcher})()</script></body>`));
      r.writeHead(200, {
        'content-type': types[path.extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      }).end(b);
    });
  })
  .listen(port, '127.0.0.1', () => {
    write(`SESSION started, http://127.0.0.1:${port}`);
    console.log(`Play at http://127.0.0.1:${port}  log: ${logFile}`);
  });
