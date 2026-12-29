// pnpm move:from-clip <id> [--compare]   Rewrites the hit of moves/<id>.json from the reviewed Blender clip in
// assets/3d/match/wrestler.glb, or draws the two side by side as frames.
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '../..');
const [id, flag] = process.argv.slice(2);
const file = path.join(root, 'moves', `${id}.json`);
const move = JSON.parse(fs.readFileSync(file, 'utf8'));
const pool = JSON.parse(fs.readFileSync(path.join(root, 'src/data/openPool.json'), 'utf8'));
const setup = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'clips', `${id}.json`), 'utf8'));
const code = (
  await build({ entryPoints: [path.join(import.meta.dirname, 'fromClip.entry.ts')], bundle: true, write: false })
).outputFiles[0].text;
const loader = fs
  .readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
const page = `<!DOCTYPE html><meta charset="utf-8">${loader.join('')}<body></body>`;
const server = http.createServer((q, r) => {
  const url = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
  fs.readFile(path.join(root, path.normalize(url)), (error, body) => {
    if (error) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }).end(
      body
    );
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
});
try {
  const tab = await browser.newPage();
  tab.on('pageerror', (e) => console.log('ERR', e.message));
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  await tab.addScriptTag({ content: code });
  // the same check the game uses, on what is about to be written
  const checker = await build({
    entryPoints: [path.join(root, 'src/data/moveFile/check.ts')],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const metadata = await build({
    entryPoints: [path.join(import.meta.dirname, 'clipSemantics.ts')],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const { retainAuthoredHit } = await import(
    `data:text/javascript,${encodeURIComponent(metadata.outputFiles[0].text)}`
  );
  const { readMove } = await import(`data:text/javascript,${encodeURIComponent(checker.outputFiles[0].text)}`);
  const request = {
    id,
    ...setup,
    category: move.category,
    attacker: pool[1][0],
    defender: pool[5][0],
    compare: flag ? move : undefined,
  };
  const out = JSON.parse(await tab.evaluate((r) => window.run(r), request));
  if (flag) {
    const dir = path.join(root, 'node_modules/.cache/compare');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    out.forEach((f, i) =>
      fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.png`), Buffer.from(f.split(',')[1], 'base64'))
    );
    console.log(dir);
  } else {
    const authored = move.results.find((r) => r.id === 'hit');
    if (!authored) throw new Error('No authored hit result');
    // Work on a copy: validation errors must not modify the file.
    const hit = { ...authored };
    hit.poses = out;
    const impact = setup.impact ?? 'impact';
    hit.impact = out.some((p) => p.id === impact) ? { pose: impact, sound: setup.sound ?? 'slam' } : null;
    const occurrences = new Map();
    const idFor = (h) => {
      if (h.id) return h.id;
      const base = `${h.who}_${h.limb === 'leftHand' ? 'left' : 'right'}_hand`;
      const count = (occurrences.get(base) ?? 0) + 1;
      occurrences.set(base, count);
      return count === 1 ? base : `${base}_${count}`;
    };
    hit.contacts = setup.holds.map((h) => ({
      id: idFor(h),
      hold: 'support',
      who: h.who,
      part: h.limb === 'leftHand' ? 'left_hand' : 'right_hand',
      against: {
        kind: 'body',
        who: h.who === 'attacker' ? 'defender' : 'attacker',
        part: h.part,
        offset: { forward: 0, up: 0, right: 0 },
      },
      fromPose: out.find((p) => p.seconds >= h.from).id,
      toPose: [...out].reverse().find((p) => p.seconds <= h.to).id,
    }));
    for (const span of setup.ringSpans ?? []) {
      const first = out.find((p) => p.seconds >= span.from && p.seconds <= span.to);
      const last = [...out].reverse().find((p) => p.seconds >= span.from && p.seconds <= span.to);
      if (!first || !last) throw new Error(`No sampled keys for ring contact ${span.id}`);
      const target = first[span.who][span.limb].target;
      if (target.kind !== 'ring') throw new Error(`No ring target for ${span.id}`);
      const part = { leftHand: 'left_hand', rightHand: 'right_hand', leftFoot: 'left_foot', rightFoot: 'right_foot' }[
        span.limb
      ];
      hit.contacts.push({
        id: span.id,
        hold: span.touches ? 'support' : 'grip',
        who: span.who,
        part,
        against: target,
        fromPose: first.id,
        toPose: last.id,
      });
    }
    const joined = retainAuthoredHit(authored, hit);
    move.results = move.results.map((r) => (r === authored ? joined : r));
    const read = readMove(move);
    if (!read.ok) throw new Error(`not written:\n${read.problems.join('\n')}`);
    fs.writeFileSync(file, `${JSON.stringify(move, null, 2)}\n`);
    console.log(file, out.length, 'poses');
  }
} finally {
  await browser.close();
  server.close();
}
