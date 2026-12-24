import * as THREE from 'three';
import { BUILDS, FACES, rngFrom, randomLook } from './looks.js';
import { applyBuild, loadParts, makeWrestler } from './wrestler.js';
import { pose, reach, rig, settle, spot } from './pose.js';
import { MOVES, sample } from './moves.js';
import { makeRing } from './ring.js';
import { impact, setSound, shake } from './feel.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b16);
scene.fog = new THREE.Fog(0x090b16, 14, 30);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x2a2430, 1.25));
const light = (color, strength, x, y, z, shadows) => {
  const l = new THREE.DirectionalLight(color, strength);
  l.position.set(x, y, z);
  if (shadows) {
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0004;
    Object.assign(l.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4 });
  }
  scene.add(l);
};
light(0xfff2e0, 2.4, 2, 7, 4, true);
light(0x8fb4ff, 1.4, -5, 3, -3);
light(0xffb0a0, 0.6, 5, 2, -2);
const ring = makeRing(scene);

/* ---------- Men ---------- */

let seed = 7, men = [], roster = [], move = MOVES[0], painted = true;
function newMan(look) {
  const man = rig(makeWrestler(look, painted), scene);
  applyBuild(man, look.build);
  return man;
}
const drop = (list) => list.forEach((m) => scene.remove(m.pivot));
function newPair(value) {
  drop(men);
  const rng = rngFrom(value);
  const a = randomLook(rng);
  const b = randomLook(rng);
  if (b.gear === a.gear) b.gear = a.trim;
  men = [newMan(a), newMan(b)];
  $('who').textContent = `${a.build} vs ${b.build}`;
}

/** One frame of the current move. */
function show(t) {
  const [a, d] = men;
  const who = { a, d };
  const poses = { a: sample(move.a, t), d: sample(move.d, t) };
  for (const key of ['a', 'd']) {
    const p = poses[key];
    if (p.run > 0) run(p, t, key === 'a' ? 0 : 0.5);
    else breathe(p, t, key);
    pose(who[key], p);
    settle(who[key], p.ground);
  }
  for (const g of move.grips) {
    const weight = g.from >= t ? 0 : t < g.full ? (t - g.from) / (g.full - g.from) : t <= g.hold ? 1 : Math.max(0, 1 - (t - g.hold) / (g.to - g.hold || 1));
    if (!weight) continue;
    const man = who[g.who];
    const pole = new THREE.Vector3(...g.pole).applyQuaternion(man.pivot.quaternion);
    reach(man, g.limb, g.side, spot(who[g.on], ...g.at), pole, weight);
  }
  ring.bend(move.ropes?.(t) ?? 0);
  return poses;
}

const lerp = (a, b, u) => a + (b - a) * u;
/** Lays a running stride over whatever the pose says. */
function run(p, t, offset) {
  const w = p.run;
  for (const [side, phase] of [['L', 0], ['R', Math.PI]]) {
    const s = t * Math.PI * 2 * 1.65 + phase + offset;
    p[`thigh${side}`] = lerp(p[`thigh${side}`], -14 - 46 * Math.sin(s), w);
    p[`knee${side}`] = lerp(p[`knee${side}`], 22 + 80 * Math.max(0, Math.cos(s)) ** 1.5, w);
    // the arm that a move has raised keeps its pose
    if (p[`lower${side}`] < 30) continue;
    p[`swing${side}`] = lerp(p[`swing${side}`], 40 * Math.sin(s), w);
    p[`elbow${side}`] = lerp(p[`elbow${side}`], 95, w);
    p[`lower${side}`] = lerp(p[`lower${side}`], 76, w);
  }
  p.spine = lerp(p.spine, Math.max(p.spine, 16), w);
  p.h += w * 0.045 * Math.abs(Math.sin(t * Math.PI * 2 * 1.65 + offset));
  p.ground *= 1 - 0.6 * w * Math.abs(Math.sin(t * Math.PI * 2 * 1.65 + offset));
}
/** A man on his feet is never quite still. */
function breathe(p, t, key) {
  if (p.ground < 0.99 || Math.abs(p.pitch) > 20) return;
  const s = Math.sin(t * 5 + (key === 'a' ? 0 : 2));
  p.spine += s * 1.6;
  p.swingL += s * 3;
  p.swingR -= s * 3;
}

/* ---------- Roster: every body type side by side ---------- */

function showRoster(on) {
  drop(roster);
  roster = [];
  men.forEach((m) => (m.pivot.visible = !on));
  if (!on) return;
  const rng = rngFrom(seed * 31 + 5);
  const columns = camera.aspect < 0.9 ? 3 : 6;
  const rows = Object.keys(BUILDS).length / columns;
  Object.keys(BUILDS).forEach((build, i) => {
    const look = randomLook(rng, build);
    look.face = (i * 2 + seed) % FACES.length;
    const man = newMan(look);
    const column = i % columns, row = Math.floor(i / columns);
    const p = sample(move.d, 0);
    Object.assign(p, { x: (column - (columns - 1) / 2) * (columns === 3 ? 0.95 : 1.1) + (row % 2 - 0.5) * 0.35,
      z: columns === 3 ? (row - (rows - 1) / 2) * 1.35 : (row - 0.5) * -1.8, yaw: (column - (columns - 1) / 2) * -5, run: 0, ground: 1,
      thighL: -6, thighR: 2, kneeL: 8, kneeR: 8, apartL: 7, apartR: 7, spine: 4, head: 0, swingL: -6, swingR: -6, lowerL: 68, lowerR: 68, elbowL: 24, elbowR: 24 });
    pose(man, p);
    settle(man, 1);
    roster.push(man);
  });
}

/* ---------- Page ---------- */

let start = performance.now(), slow = false, held = false, rosterOn = false, last = 0, soundOn = false;
const focus = new THREE.Vector3(0, 0.8, 0);
let high = 0, far = 9;
function aim(x, spread, top, snap) {
  // pull back and look up when somebody leaves the mat
  const extra = Math.max(0, top - 1.1);
  high = snap ? extra : lerp(high, extra, extra > high ? 0.2 : 0.05);
  const yaw = (Number($('view').value) * Math.PI) / 180;
  const tall = camera.aspect < 0.9;
  focus.x = snap ? x : lerp(focus.x, x, 0.08);
  // a phone held upright has no width to spare, so it follows the two of them closely
  const half = rosterOn ? (tall ? 1.95 : 3.6) : tall ? Math.max(1.25, spread / 2 + 0.8) : Math.max(2.0, spread / 2 + 1.1);
  const nearest = rosterOn ? 9 : 6;
  const wanted = Math.max(nearest, half / (Math.tan((15 * Math.PI) / 180) * camera.aspect)) * (1 + high * (tall ? 0.12 : 0.3));
  far = snap ? wanted : lerp(far, wanted, 0.06);
  focus.y = rosterOn && tall ? 0.6 : 0.8 + high * 0.55;
  const lift = tall ? (rosterOn ? 0.42 : 0.2) : 0.11;
  camera.position.set(focus.x + Math.sin(yaw) * far, 1.05 + high * 0.3 + far * lift, Math.cos(yaw) * far);
  camera.lookAt(focus);
}
function render(t, snap) {
  if (!rosterOn) {
    const p = show(t);
    aim((p.a.x + p.d.x) / 2 * 0.8, Math.abs(p.a.x - p.d.x), Math.max(p.a.h * men[0].build.h, p.d.h * men[1].build.h), snap);
  } else aim(0, 0, 0, true);
  if (!rosterOn) shake(camera, move, t);
  renderer.render(scene, camera);
}
function frame(now) {
  if (!held) {
    const t = (((now - start) / 1000) * (slow ? 0.3 : 1)) % move.length;
    impact(move, last, t);
    last = t;
    render(t);
  }
  requestAnimationFrame(frame);
}
// the picture stops where the buttons start
function resize() {
  const height = innerHeight - $('bar').offsetHeight;
  renderer.setSize(innerWidth, height);
  camera.aspect = innerWidth / height;
  camera.updateProjectionMatrix();
}
const restart = () => {
  start = performance.now();
  last = 0;
};
addEventListener('resize', resize);
for (const [i, m] of MOVES.entries()) $('move').add(new Option(m.name, i));
$('move').onchange = () => {
  move = MOVES[$('move').value];
  if (rosterOn) $('roster').click();
  focus.x = (move.a[0].x + move.d[0].x) / 2;
  restart();
};
$('replay').onclick = restart;
$('sound').onclick = () => {
  soundOn = !soundOn;
  setSound(soundOn);
  $('sound').textContent = `SOUND: ${soundOn ? 'ON' : 'OFF'}`;
};
$('slow').onclick = () => {
  slow = !slow;
  restart();
  $('slow').textContent = `SLOW: ${slow ? 'ON' : 'OFF'}`;
};
$('men').onclick = () => {
  seed++;
  newPair(seed);
  showRoster(rosterOn);
  restart();
};
$('style').onclick = () => {
  painted = !painted;
  newPair(seed);
  showRoster(rosterOn);
  $('style').textContent = `LOOK: ${painted ? 'PAINTED' : 'REALISTIC'}`;
};
$('roster').onclick = () => {
  rosterOn = !rosterOn;
  showRoster(rosterOn);
  $('roster').textContent = rosterOn ? 'BACK TO THE MATCH' : 'ROSTER';
  $('who').textContent = rosterOn ? '12 body types, 24 faces, no new art' : `${men[0].look.build} vs ${men[1].look.build}`;
  restart();
};

window.addEventListener('error', (e) => ($('msg').textContent = `Error: ${e.message}`));
loadParts(window.MODELS, window.TEXTURES)
  .then(() => {
    newPair(seed);
    $('msg').textContent = '';
    resize();
    // for screenshots
    window.seek = (t, index = 0) => {
      held = true;
      move = MOVES[index];
      $('move').value = index;
      render(t, true);
    };
    window.trial = { newPair, roster: () => $('roster').click() };
    requestAnimationFrame(frame);
  })
  .catch((e) => ($('msg').textContent = `Error: ${e.message}`));
