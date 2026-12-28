// Exercise real exported clips at known times, independently of the full phone-match.mjs playthrough.
// THREE_PACKAGE_DIR must point to the same Three package as index.html.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const three = path.resolve(process.env.THREE_PACKAGE_DIR);
const output = path.resolve(process.env.EVIDENCE || 'tools/playtest/shots/transitions');
mkdirSync(output, { recursive: true });
const bundle = await build({
  stdin: {
    contents: `
    import * as THREE from 'three';
    import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
    import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
    import { MatchStage } from './src/scenes/three/matchStage';
    Object.assign(window,{THREE,SkeletonUtils,GLTFLoader,MatchStage});
  `,
    resolveDir: root,
  },
  alias: { three },
  bundle: true,
  write: false,
  format: 'iife',
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.route('**/*', (route) => {
      const name = new URL(route.request().url()).pathname;
      if (name === '/') return route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' });
      if (/^\/assets\/3d\/match\/[a-z_]+\.glb$/.test(name)) return route.fulfill({ path: path.join(root, name) });
      return route.abort();
    });
    await page.goto('http://localhost/');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const result = await page.evaluate(async () => {
      const stage = await window.MatchStage.start(document.body);
      cancelAnimationFrame(stage.raf);
      stage.layout({ width: innerWidth, top: 0, bottom: innerHeight });
      const states = ['up', 'up'];
      stage.readPoses = () => states;
      const snapshots = {};
      // Step the real mixers and camera every 50 ms. Only draw the selected checkpoints.
      const render = stage.renderer.render.bind(stage.renderer);
      stage.renderer.render = () => {};
      const positions = () => stage.men.map((m) => m.motion.position());
      const pose = () => stage.men.flatMap((m) => m.bones.map((b) => b.getWorldPosition(new window.THREE.Vector3())));
      const check = (ok, label) => {
        if (!ok) throw Error(label + JSON.stringify(positions()));
      };
      let jump = 0;
      function transition(fn) {
        const before = pose();
        fn();
        pose().forEach((v, i) => {
          jump = Math.max(jump, v.distanceTo(before[i]));
        });
        check(jump < 0.001, 'pose popped ' + jump);
      }
      function tick(n) {
        for (let i = 0; i < n; i++) {
          stage.last = performance.now() - 50;
          stage.tick();
          cancelAnimationFrame(stage.raf);
        }
      }
      function shot(name) {
        stage.fitCamera();
        render(stage.scene, stage.camera);
        snapshots[name] = stage.canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
      }
      function move(player, id, down) {
        transition(() => stage.playMove(player, id, 'land', true));
        tick(Math.ceil(stage.moveRemaining * 20) + 1);
        stage.finishMove();
        states[player ? 1 : 0] = down ? 'down' : 'up';
        tick(1);
      }
      tick(2);
      shot('01-ready');
      for (const player of [true, false]) {
        transition(() => stage.playMove(player, 'quick_jabs', 'land', true));
        let closest = Infinity;
        while (stage.moveRemaining > 0) {
          tick(1);
          const [a, b] = player ? stage.men : [...stage.men].reverse();
          const point = (m, n) => m.root.getObjectByName(n).getWorldPosition(new window.THREE.Vector3());
          const gap = Math.min(...['hand_l', 'hand_r'].map((n) => point(a, n).distanceTo(point(b, 'Head'))));
          if (gap < closest) {
            closest = gap;
            shot(player ? '02-jab' : '03-counter');
          }
        }
        check(closest < 0.34, 'missed jab ' + closest);
        stage.finishMove();
        tick(6);
      }
      move(true, 'snap_suplex', true);
      shot('04-landing');
      const landed = positions()[1];
      tick(45);
      check(positions()[1].distanceTo(landed) < 0.001, 'lost landing');
      check(positions()[0].x > positions()[1].x, 'failed to swap sides');
      shot('05-recovery');
      move(true, 'leg_drop', true);
      tick(20);
      check(positions()[1].y < 0.4, 'leg drop reset');
      shot('06-beaten');
      transition(() => stage.playPresentation('pin', true));
      tick(12);
      check(positions()[1].y < 0.4, 'pin reset');
      shot('07-cover');
      stage.playPresentation('pin-release', true, 0);
      states[1] = 'up';
      tick(45);
      check(
        positions().every((p) => p.y > 0.7),
        'get-up'
      );
      for (const player of [false, true]) {
        transition(() => stage.playPresentation('throw', player));
        const index = player ? 0 : 1;
        check(stage.men[index].motion.action.getClip().name === 'body_slam_A', 'heave roles');
        tick(20);
        check((positions()[index].x - positions()[1 - index].x) * (player ? 1 : -1) > 0, 'heave side');
        if (!player) {
          stage.playPresentation('throw-launch', false, 0);
          tick(16);
          stage.playPresentation('throw-held', false, 0);
          tick(8);
        }
      }
      transition(() => stage.playPresentation('throw-launch', true, 1));
      tick(16);
      stage.playPresentation('throw-held', true, 1);
      states[1] = 'down';
      stage.playPresentation('outside', false, 1);
      tick(30);
      const outside = positions()[1];
      check(outside.y < 0 && Math.abs(outside.x) > 2.6, 'standing outside');
      shot('08-floor');
      stage.playPresentation('run-in-hit', false);
      tick(12);
      check(positions()[1].distanceTo(outside) < 0.001, 'run-in reset');
      states[1] = 'up';
      // Tap Get In as soon as the menu unlocks, while the floor get-up is still playing.
      tick(innerWidth === 844 ? 40 : 9);
      if (innerWidth === 844) check(positions()[1].y > 0.2, 'floor get-up');
      shot('09-rise');
      transition(() => stage.playPresentation('outside', false, 0));
      tick(45);
      check(Math.abs(positions()[1].x) < 2.6 && positions()[1].y > 0.7, 'return');
      check(positions()[0].distanceTo(positions()[1]) > 0.75, 'return overlap');
      shot('10-return');
      stage.dispose();
      return { jump, snapshots };
    });
    for (const [name, data] of Object.entries(result.snapshots))
      writeFileSync(path.join(output, width + '-' + name + '.jpg'), Buffer.from(data, 'base64'));
    console.log(width, height, 'max instantaneous bone displacement (m)', result.jump);
    await page.close();
  }
} finally {
  await browser.close();
}
