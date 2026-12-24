import { WRESTLER_TEMPLATES as ROSTER } from '../../src/data/roster';
import {
  GROUP_LABEL, moveLength, POSE_NAMES, sampleMove, STANCE_LABEL,
  type Anchor, type BodyKey, type Ease, type Fx, type Loop, type Piece, type MoveGroup, type MoveKey, type MoveRules, type MoveSpec, type RingAnchors, type Stance,
} from '../../src/data/moves/format';
import { EDITS, loopsOf, ORIGINALS } from '../../src/data/moves';
import { DOLL_ASSETS, DOLL_FRAME_H, DOLL_FRAME_W, dollFrameOrigin, frameOfPose, registerDollImage } from '../../src/systems/paperDoll';
import { drawHeldWeapon, WEAPON_ART } from '../../src/systems/weaponArt';
import { carryLater, copyLayers, offsetOf, pastePose, pinPoint, retime, setPose, turnPinned, addPiece, removePiece, setJoint, sharePieces, copyBends, type Pin } from './edit';
import { floorHeight } from './snap';
import { newest, openStore, type Entry, type Store } from './store';
import { drawFrame, drawPose, makePuppet, paintedPoints, type Puppet, type Stage } from './puppets';

interface Saved { keys: MoveKey[]; rules: MoveRules; note: string }
declare global {
  interface Window { editorReady?: boolean }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ALL_MOVES = [...ORIGINALS.values()];
const WRESTLER_TEMPLATES = Object.values(ROSTER);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const RING: RingAnchors = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const DRAFT_STORE = 'suplex_move_drafts';

const saved = new Map<string, Saved>();
const drafts = new Map<string, Saved>();
let store: Store | null = null;
let move: MoveSpec = ALL_MOVES[0];
let draft: Saved = original(move);
let undo: string[] = [];
let redo: string[] = [];
let step = 0;
let who: 'a' | 'd' = 'a';
let time = 0;
let playing = true;
let speed = 1;
let grid = false;
/** How many steps back are drawn faintly under the one being worked on. */
let ghosts: 'none' | 'last' | 'all' = 'none';
let ghostNext = false;
let showPaths = false;
let zoom = 1;
/** The point the zoomed view is centred on, held still while dragging. */
let focus = { x: 0, y: 0 };
let showBodies = false;
let copied: BodyKey | null = null;
let pinning = false;
let pin: (Pin & { who: 'a' | 'd' }) | null = null;
let locked: 'a' | 'd' | null = null;
let carry = false;
/** First and last step of the part being replayed. */
let loop: { from?: number; to?: number } = {};
/** With the grid on, dragging lands on these, in body heights. */
const GRID = 0.05;
let puppets: { a: Puppet; d: Puppet };
const canvas = $<HTMLCanvasElement>('stage');
const ctx = canvas.getContext('2d')!;

function original(m: MoveSpec): Saved {
  return { keys: clone(m.keys), rules: clone(m.rules), note: '' };
}
const isDirty = () => JSON.stringify(draft) !== JSON.stringify(saved.get(move.id) ?? original(move));

function say(text: string, tone: '' | 'good' | 'bad' = ''): void {
  $('status').textContent = text;
  $('status').className = tone;
}

/** Call before changing the draft. Dragging passes false after the first change, so it undoes in one go. */
function remember(first = true): void {
  if (!first) return;
  redo = [];
  undo.push(JSON.stringify(draft));
  if (undo.length > 100) undo.shift();
}
function changed(): void {
  if (isDirty()) drafts.set(move.id, clone(draft));
  else drafts.delete(move.id);
  say(isDirty() ? 'Not saved yet.' : '');
  try {
    localStorage.setItem(DRAFT_STORE, JSON.stringify([...drafts]));
  } catch { /* Private windows have no storage; the draft still lives in this page. */ }
  refresh();
}

/** Which way he faces on screen: -1 is mirrored. */
const flipOf = (w: 'a' | 'd', b: BodyKey): 1 | -1 => (b.f === (w === 'a' ? 1 : -1) ? 1 : -1);

/** After moving or tilting the picked man: the later steps follow if that is on. */
function commit(): void {
  const before = undo.length ? (JSON.parse(undo[undo.length - 1]) as Saved) : null;
  if (carry && before && before.keys.length === draft.keys.length) carryLater(draft.keys, step, who, before.keys[step][who]);
  changed();
}

/** Tilts him, about the pinned spot when he has one. */
function tilt(b: BodyKey, degrees: number): void {
  if (pin?.who === who) turnPinned(b, pin, degrees, flipOf(who, b));
  else b.r = degrees;
}

function lockedOut(): boolean {
  if (locked !== who) return false;
  say('He is locked. Unlock him to move him.', 'bad');
  return true;
}

/** Puts an earlier or later version of the draft back. */
function restore(from: string[], to: string[]): void {
  const back = from.pop();
  if (!back) return;
  to.push(JSON.stringify(draft));
  draft = JSON.parse(back) as Saved;
  step = Math.min(step, draft.keys.length - 1);
  time = draft.keys[step].t;
  $<HTMLTextAreaElement>('note').value = draft.note;
  changed();
}

function fillMoves(): void {
  const select = $<HTMLSelectElement>('move');
  select.replaceChildren();
  for (const group of Object.keys(GROUP_LABEL) as MoveGroup[]) {
    const box = document.createElement('optgroup');
    box.label = GROUP_LABEL[group];
    for (const m of ALL_MOVES.filter((x) => x.group === group)) {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = m.name + (drafts.has(m.id) ? ' (not saved)' : saved.has(m.id) ? ' (changed)' : '');
      box.append(o);
    }
    select.append(box);
  }
  select.value = move.id;
}

function open(id: string): void {
  move = ALL_MOVES.find((m) => m.id === id) ?? ALL_MOVES[0];
  draft = clone(drafts.get(move.id) ?? saved.get(move.id) ?? original(move));
  undo = [];
  redo = [];
  loop = {};
  pin = null;
  step = 0;
  time = 0;
  playing = true;
  $<HTMLTextAreaElement>('note').value = draft.note;
  refresh();
}

function goTo(i: number): void {
  step = Math.max(0, Math.min(draft.keys.length - 1, i));
  time = draft.keys[step].t;
  playing = false;
  centre();
  refresh();
}

function button(text: string, on: () => void, active = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  if (active) b.className = 'on';
  b.onclick = on;
  return b;
}

/** A slider with fine-step buttons. */
function slider(label: string, value: number, min: number, max: number, inc: number, unit: string, set: (v: number) => void, done: () => void = changed): HTMLElement {
  const row = document.createElement('label');
  row.className = 'f';
  const name = document.createElement('span');
  name.textContent = label;
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: String(Math.min(min, value)), max: String(Math.max(max, value)), step: String(inc), value: String(value) });
  input.setAttribute('aria-label', label);
  const out = document.createElement('output');
  const show = (v: number) => (out.textContent = `${inc < 1 ? Math.round(v * 100) : Math.round(v)}${unit}`);
  show(value);
  let first = true;
  input.oninput = () => {
    remember(first);
    first = false;
    set(Number(input.value));
    show(Number(input.value));
  };
  input.onchange = () => done();
  const nudge = (d: number) => () => {
    remember();
    set(Math.round((Number(input.value) + d * inc) * 1000) / 1000);
    done();
  };
  const less = button('−', nudge(-1));
  const more = button('+', nudge(1));
  less.setAttribute('aria-label', `${label} less`);
  more.setAttribute('aria-label', `${label} more`);
  row.append(name, less, input, more, out);
  return row;
}

function choice<T extends string>(label: string, value: T, options: ReadonlyArray<readonly [T, string]>, set: (v: T) => void): HTMLElement {
  const row = document.createElement('label');
  row.className = 's';
  const name = document.createElement('span');
  name.textContent = label;
  const select = document.createElement('select');
  for (const [v, text] of options) select.append(new Option(text, v));
  select.value = value;
  select.onchange = () => {
    remember();
    set(select.value as T);
    changed();
  };
  row.append(name, select);
  return row;
}

const POSE_LABEL: Record<(typeof POSE_NAMES)[number], string> = {
  stand: 'Stand', step1: 'Step 1', step2: 'Step 2', punch: 'Punch', armsup: 'Arms up', hurt: 'Hurt', kneel: 'Kneel', flex: 'Flex',
  reach: 'Reach', grip: 'Grip', bridge: 'Bridge', upsidedown: 'Upside down', kick: 'Kick', folded: 'Bent over', onback: 'On his back',
  onbelly: 'On his belly', backturned: 'Back turned', sitpull: 'Sit and pull', bellypulled: 'Chin pulled up', clothesline: 'Clothesline',
  windup: 'Wind up', swing: 'Swing', headlock: 'Headlock', sit: 'Sitting',
  ger_a1: 'German: waistlock', ger_a2: 'German: load', ger_a3: 'German: arch', ger_a4: 'German: bridge',
  ger_d1: 'German: grabbed', ger_d2: 'German: lifted', ger_d3: 'German: going over', ger_d4: 'German: landed',
  ver_a1: 'Suplex: lock', ver_a2: 'Suplex: lift', ver_a3: 'Suplex: hang', ver_a4: 'Suplex: crashed',
  ver_d1: 'Suplex: grabbed', ver_d2: 'Suplex: rising', ver_d3: 'Suplex: upside down', ver_d4: 'Suplex: landed',
};

function drawPoses(): void {
  const box = $('poses');
  box.replaceChildren();
  const current = draft.keys[step][who].p;
  const names: Array<BodyKey['p']> = [...POSE_NAMES, 'walk', 'run'];
  for (const p of names) {
    const real = p === 'walk' || p === 'run' ? 'step1' : p;
    const b = button('', () => {
      remember();
      setPose(draft.keys[step][who], p);
      sharePieces(draft.keys, step, who);
      changed();
    }, p === current);
    const c = document.createElement('canvas');
    c.width = 136;
    c.height = 120;
    const [sx, sy] = dollFrameOrigin(frameOfPose(real));
    c.getContext('2d')!.drawImage(puppets[who], sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, 0, 0, 136, 119);
    b.append(c, p === 'walk' ? 'Walking' : p === 'run' ? 'Running' : POSE_LABEL[real]);
    box.append(b);
  }
}

const cutCanvas = $<HTMLCanvasElement>('cut');
const CUT_ZOOM = cutCanvas.width / DOLL_FRAME_W;
let tracing: Loop | null = null;

const shownPose = (): (typeof POSE_NAMES)[number] => {
  const p = draft.keys[step][who].p;
  return p === 'walk' || p === 'run' ? 'step1' : p;
};

/** This step's loops, whether or not he is tucked. */
const stepLoops = (): Loop[] => loopsOf({ p: shownPose(), cut: draft.keys[step][who].cut });

/** Tucks or untucks him on this step only. */
function setTuck(on: boolean): void {
  const b = draft.keys[step][who];
  if (on && (b.p === 'walk' || b.p === 'run')) return say('A walking man cannot be cut. Give this step a still pose.', 'bad');
  if (on && !stepLoops().length) return say('Drag a loop round the part first.', 'bad');
  remember();
  if (on) b.tuck = true;
  else delete b.tuck;
  changed();
}

function setLoops(loops: Loop[]): void {
  const b = draft.keys[step][who];
  if (b.p === 'walk' || b.p === 'run') return say('A walking man cannot be cut. Give this step a still pose.', 'bad');
  remember();
  b.cut = loops;
  if (loops.length) b.tuck = true;
  else delete b.tuck;
  changed();
}

function drawCut(): void {
  const c = cutCanvas.getContext('2d')!;
  c.clearRect(0, 0, cutCanvas.width, cutCanvas.height);
  const [sx, sy] = dollFrameOrigin(frameOfPose(shownPose()));
  c.drawImage(puppets[who], sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, 0, 0, cutCanvas.width, cutCanvas.height);
  c.lineWidth = 3;
  c.strokeStyle = '#ffcb3d';
  c.fillStyle = 'rgba(111,183,255,.35)';
  for (const loop of [...stepLoops(), ...(tracing ? [tracing] : [])]) {
    c.beginPath();
    for (const [x, y] of loop) c.lineTo(x * CUT_ZOOM, y * CUT_ZOOM);
    if (loop !== tracing) {
      c.closePath();
      c.fill();
    }
    c.stroke();
  }
  const on = !!draft.keys[step][who].tuck;
  $('tuck').classList.toggle('on', on);
  $('tuck').setAttribute('aria-pressed', String(on));
}

function wireCuts(): void {
  const at = (e: PointerEvent): [number, number] => {
    const r = cutCanvas.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * DOLL_FRAME_W), Math.round(((e.clientY - r.top) / r.height) * DOLL_FRAME_H)];
  };
  cutCanvas.onpointerdown = (e) => {
    goTo(step);
    tracing = [at(e)];
    cutCanvas.setPointerCapture(e.pointerId);
  };
  cutCanvas.onpointermove = (e) => {
    if (!tracing) return;
    const [x, y] = at(e);
    const [px, py] = tracing[tracing.length - 1];
    if (Math.hypot(x - px, y - py) < 2) return;
    tracing.push([x, y]);
    drawCut();
  };
  cutCanvas.onpointerup = () => {
    const loop = tracing;
    tracing = null;
    if (!loop || loop.length < 3) return drawCut();
    setLoops([...stepLoops(), loop]);
    drawCut();
  };
  cutCanvas.onpointercancel = () => {
    tracing = null;
    drawCut();
  };
  $('tuck').onclick = () => setTuck(!draft.keys[step][who].tuck);
  $('cut-clear').onclick = () => setLoops([]);
  $('cut-all').onclick = () => {
    remember();
    const n = copyLayers(draft.keys, step, who);
    changed();
    say(`These layers are now on ${n} ${n === 1 ? 'step' : 'steps'}.`, 'good');
  };
}

const poseCanvas = $<HTMLCanvasElement>('pose');
const POSE_ZOOM = 3;
/** Frame pixels of spare room round the pose, for a limb turned past its edge. */
const POSE_SPARE = 32;
/** The piece being worked on, and what the next touch on the pose does. */
let picked = 0;
let posing: 'turn' | 'cut' | 'joint' = 'turn';

const piecesHere = (): Piece[] => draft.keys[step][who].pieces ?? [];

function drawPosing(): void {
  const c = poseCanvas.getContext('2d')!;
  const b = draft.keys[step][who];
  const pieces = piecesHere();
  picked = Math.max(0, Math.min(picked, pieces.length - 1));
  c.resetTransform();
  c.clearRect(0, 0, poseCanvas.width, poseCanvas.height);
  c.scale(POSE_ZOOM, POSE_ZOOM);
  c.translate(POSE_SPARE, POSE_SPARE);
  const shown = { ...b, p: shownPose() };
  drawPose(c, puppets[who], shown, 'part');
  drawPose(c, puppets[who], shown, 'rest');
  c.lineWidth = 1;
  c.strokeStyle = '#ffcb3d';
  const piece = pieces[picked];
  if (piece && posing !== 'cut') {
    const [jx, jy] = [piece.joint[0] + piece.x, piece.joint[1] + piece.y];
    c.save();
    c.translate(jx, jy);
    c.rotate((piece.r * Math.PI) / 180);
    c.translate(-piece.joint[0], -piece.joint[1]);
    c.setLineDash([3, 3]);
    c.beginPath();
    for (const [x, y] of piece.loop) c.lineTo(x, y);
    c.closePath();
    c.stroke();
    c.restore();
    c.fillStyle = '#ff6b6b';
    c.beginPath();
    c.arc(jx, jy, 3, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  if (tracing && posing === 'cut') {
    c.beginPath();
    for (const [x, y] of tracing) c.lineTo(x, y);
    c.stroke();
  }
}

function drawPieces(): void {
  const pieces = piecesHere();
  drawPosing();
  lit('piece-new', posing === 'cut');
  lit('piece-joint', posing === 'joint');
  // until a limb is cut there is nothing for these to work on
  for (const id of ['piece-joint', 'piece-delete', 'piece-all']) $(id).hidden = !pieces.length;
  $('piece-none').hidden = pieces.length > 0;
  $('pieces').replaceChildren(
    ...pieces.map((_, i) =>
      button(`Limb ${i + 1}`, () => {
        picked = i;
        posing = 'turn';
        refresh();
      }, i === picked)
    )
  );
  const piece = pieces[picked];
  if (!piece) return $('piece-fields').replaceChildren();
  $('piece-fields').replaceChildren(
    slider('Bend', piece.r, -180, 180, 1, '°', (v) => (piece.r = v)),
    slider('Slide left / right', piece.x, -60, 60, 1, '', (v) => (piece.x = v)),
    slider('Slide up / down', piece.y, -60, 60, 1, '', (v) => (piece.y = v)),
    choice<Piece['layer']>('Drawn', piece.layer, [['front', 'Over his body'], ['back', 'Behind his body'], ['under', 'Behind the other man']], (v) => (piece.layer = v))
  );
}

function wirePieces(): void {
  const at = (e: PointerEvent): [number, number] => {
    const r = poseCanvas.getBoundingClientRect();
    const to = (v: number, size: number, pixels: number) => Math.round((v / size) * (pixels / POSE_ZOOM) - POSE_SPARE);
    return [to(e.clientX - r.left, r.width, poseCanvas.width), to(e.clientY - r.top, r.height, poseCanvas.height)];
  };
  let turning: { from: number; r: number; moved: boolean } | null = null;
  const angle = ([x, y]: [number, number], p: Piece) => (Math.atan2(y - p.joint[1] - p.y, x - p.joint[0] - p.x) * 180) / Math.PI;
  poseCanvas.onpointerdown = (e) => {
    const b = draft.keys[step][who];
    if (b.p === 'walk' || b.p === 'run') return say('A walking man cannot be bent. Give this step a still pose.', 'bad');
    goTo(step);
    const point = at(e);
    const piece = piecesHere()[picked];
    if (posing === 'joint' && piece) {
      remember();
      setJoint(draft.keys, step, who, picked, point);
      posing = 'turn';
      changed();
      return say('Now drag the limb to bend it.', 'good');
    }
    if (posing === 'cut') tracing = [point];
    else if (piece) turning = { from: angle(point, piece), r: piece.r, moved: false };
    else return say('Press "Cut a limb" first.', 'bad');
    poseCanvas.setPointerCapture(e.pointerId);
  };
  poseCanvas.onpointermove = (e) => {
    const piece = piecesHere()[picked];
    if (turning && piece) {
      // the short way round, so passing behind the joint does not spin him a full turn
      const by = ((((angle(at(e), piece) - turning.from + 180) % 360) + 360) % 360) - 180;
      if (!turning.moved && Math.abs(by) < 2) return;
      remember(!turning.moved);
      turning.moved = true;
      piece.r = Math.round(turning.r + by);
      return drawPosing();
    }
    if (!tracing || posing !== 'cut') return;
    const [x, y] = at(e);
    const [px, py] = tracing[tracing.length - 1];
    if (Math.hypot(x - px, y - py) < 2) return;
    tracing.push([x, y]);
    drawPosing();
  };
  poseCanvas.onpointerup = poseCanvas.onpointercancel = () => {
    if (turning) {
      const { moved } = turning;
      turning = null;
      if (moved) changed();
      return;
    }
    const loop = tracing;
    tracing = null;
    if (!loop || loop.length < 3) return drawPosing();
    remember();
    addPiece(draft.keys, step, who, loop, loop[0]);
    picked = piecesHere().length - 1;
    posing = 'joint';
    changed();
    say('Now tap its joint: shoulder, elbow, hip or knee.', 'good');
  };
  $('piece-new').onclick = () => {
    posing = posing === 'cut' ? 'turn' : 'cut';
    if (posing === 'cut') say('Drag a loop around one limb.');
    goTo(step);
  };
  $('piece-joint').onclick = () => {
    posing = posing === 'joint' ? 'turn' : 'joint';
    if (posing === 'joint') say('Tap where the limb should turn.');
    goTo(step);
  };
  $('piece-delete').onclick = () => {
    if (!piecesHere().length) return;
    remember();
    removePiece(draft.keys, step, who, picked);
    posing = 'turn';
    changed();
  };
  $('piece-all').onclick = () => {
    remember();
    const n = copyBends(draft.keys, step, who);
    changed();
    say(`This bend is now on ${n} ${n === 1 ? 'step' : 'steps'}.`, 'good');
  };
}

function drawFields(): void {
  const key = draft.keys[step];
  const b = key[who];
  const box = $('fields');
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.style.marginBottom = '10px';
  chips.append(
    button('Turn him around', () => {
      if (lockedOut()) return;
      remember();
      const turned = b.f === 1 ? -1 : 1;
      if (pin?.who === who) {
        const [was] = offsetOf(pin, b.r, flipOf(who, b));
        const [now] = offsetOf(pin, b.r, flipOf(who, { ...b, f: turned }));
        b.x = Math.round((b.x + was - now) * 1000) / 1000;
      }
      b.f = turned;
      changed();
    }),
    button('Bring to front', () => { remember(); key.front = who; changed(); })
  );
  const steps = document.createElement('div');
  steps.className = 'chips';
  steps.append(
    button('Add a step after this', () => {
      remember();
      const copy = clone(key);
      delete copy.fx;
      for (const k of draft.keys.slice(step + 1)) k.t += 150;
      copy.t += 150;
      draft.keys.splice(step + 1, 0, copy);
      step++;
      time = copy.t;
      changed();
    }),
    button('Delete this step', () => {
      if (draft.keys.length < 3 || step === 0) return say('The first step has to stay.', 'bad');
      remember();
      draft.keys.splice(step, 1);
      step = Math.min(step, draft.keys.length - 1);
      time = draft.keys[step].t;
      changed();
    })
  );
  const before = draft.keys[step - 1]?.t ?? 0;
  const snaps = document.createElement('div');
  snaps.className = 'chips';
  snaps.style.marginBottom = '10px';
  snaps.append(
    button('Snap to mat', () => {
      if (lockedOut()) return;
      remember();
      b.y = Math.round(floorHeight(paintedPoints(puppets[who], { ...b, p: shownPose() }), b.r, flipOf(who, b)) * 100) / 100;
      commit();
    }),
    button('Same height on every step like this', () => {
      remember();
      const same = draft.keys.filter((k) => k[who].p === b.p);
      for (const k of same) k[who].y = b.y;
      changed();
      say(`Set the height on ${same.length} ${same.length === 1 ? 'step' : 'steps'}.`, 'good');
    })
  );
  box.replaceChildren(
    chips,
    slider('Left / right', b.x, -3, 3, 0.01, '', (v) => { if (locked !== who) b.x = v; }, commit),
    slider('Height', b.y, -0.3, 2, 0.01, '', (v) => { if (locked !== who) b.y = v; }, commit),
    snaps,
    slider('Tilt', b.r, -180, 180, 1, '°', (v) => { if (locked !== who) tilt(b, v); }, commit),
    ...(move.group === 'weapon' ? [slider('Weapon angle', key.w ?? 0, -180, 180, 1, '°', (v) => (key.w = v))] : []),
    ...(step > 0
      ? [
          slider('Time taken', key.t - before, 10, 1000, 10, 'ms', (v) => {
            const shift = before + v - key.t;
            for (const k of draft.keys.slice(step)) k.t += shift;
            time = key.t;
          }),
          choice<Ease>('How he gets there', key.e, [['smooth', 'Smoothly'], ['steady', 'Steady speed'], ['speedup', 'Speeding up'], ['slowdown', 'Slowing down'], ['snap', 'All at once']], (v) => (key.e = v)),
        ]
      : []),
    choice<Fx | 'none'>('What happens here', key.fx ?? 'none', [['none', 'Nothing'], ['hit', 'Hit lands'], ['slam', 'Body hits the mat'], ['rope', 'Ropes bounce'], ['whoosh', 'Whoosh'], ['crowd', 'Crowd pops']], (v) => {
      if (v === 'none') delete key.fx;
      else key.fx = v;
    }),
    choice<Anchor | 'foe'>('Measured from', b.at ?? 'foe', [['foe', 'Where the opponent stood'], ['nearRope', 'The ropes behind the attacker'], ['farRope', 'The ropes behind the opponent'], ['post', 'The top of the corner post']], (v) => {
      if (v === 'foe') delete b.at;
      else b.at = v;
    }),
    steps
  );
}

function describe(r: MoveRules): string {
  const price = [`${r.stamina} stamina`, ...(r.momentum ? [`${r.momentum} momentum`] : [])].join(' and ');
  const where = r.foe.map((s) => STANCE_LABEL[s].toLowerCase()).join(' or ') || 'nowhere (pick a position)';
  return [
    `Costs ${price}.`,
    `The opponent must be ${where}${r.foeHealthMax < 100 ? ` and at ${r.foeHealthMax}% health or less` : ''}.`,
    r.myStaminaMin ? `You need at least ${r.myStaminaMin}% stamina.` : '',
    `It leaves him ${STANCE_LABEL[r.leaves].toLowerCase()}.`,
  ].filter(Boolean).join(' ');
}

function drawRules(): void {
  const r = draft.rules;
  $('summary').textContent = describe(r);
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.style.margin = '6px 0 12px';
  for (const s of Object.keys(STANCE_LABEL) as Stance[]) {
    const on = r.foe.includes(s);
    const b = button(STANCE_LABEL[s], () => {
      remember();
      r.foe = on ? r.foe.filter((x) => x !== s) : [...r.foe, s];
      changed();
    }, on);
    b.setAttribute('aria-pressed', String(on));
    chips.append(b);
  }
  const heading = document.createElement('strong');
  heading.textContent = 'The opponent must be';
  $('rules').replaceChildren(
    slider('Stamina cost', r.stamina, 0, 60, 1, '', (v) => (r.stamina = v)),
    slider('Momentum cost', r.momentum, 0, 100, 5, '', (v) => (r.momentum = v)),
    slider('Your stamina at least', r.myStaminaMin, 0, 100, 5, '%', (v) => (r.myStaminaMin = v)),
    slider('His health at most', r.foeHealthMax, 5, 100, 5, '%', (v) => (r.foeHealthMax = v)),
    slider('Damage', r.power, 0.1, 3, 0.05, '%', (v) => (r.power = v)),
    heading,
    chips,
    choice<Stance>('Leaves him', r.leaves, [['up', 'Standing'], ['back', 'Turned around'], ['down', 'Down']], (v) => (r.leaves = v))
  );
}

function refresh(): void {
  const list = $('steps');
  const left = list.scrollLeft;
  list.replaceChildren(
    ...draft.keys.map((k, i) => {
      const b = button(String(i + 1), () => goTo(i), i === step);
      b.setAttribute('aria-label', `Step ${i + 1}`);
      if (k.fx === 'hit' || k.fx === 'slam') b.dataset.fx = k.fx;
      return b;
    })
  );
  list.scrollLeft = left;
  $('undo').toggleAttribute('disabled', undo.length === 0);
  $('redo').toggleAttribute('disabled', redo.length === 0);
  $('paste-pose').toggleAttribute('disabled', !copied);
  $('loop-off').toggleAttribute('disabled', loop.from === undefined && loop.to === undefined);
  lit('lock', locked === who);
  lit('pin', pinning || pin?.who === who);
  drawTimeline();
  $('save').toggleAttribute('disabled', !store || !isDirty());
  for (const b of document.querySelectorAll<HTMLElement>('[data-who]')) b.classList.toggle('on', b.dataset.who === who);
  drawPoses();
  drawCut();
  drawPieces();
  drawFields();
  drawRules();
  fillMoves();
}

function lit(id: string, on: boolean): void {
  $(id).classList.toggle('on', on);
  $(id).setAttribute('aria-pressed', String(on));
}

/** Where the playback starts and stops: the looped steps, or the whole move with a breath at the end. */
function span(): [start: number, end: number] {
  const last = draft.keys.length - 1;
  const from = Math.min(loop.from ?? 0, last);
  const to = Math.max(from, Math.min(loop.to ?? last, last));
  return [draft.keys[from].t, draft.keys[to].t + (loop.to === undefined ? 350 : 150)];
}

function drawTimeline(): void {
  const box = $('timeline');
  const length = moveLength(draft.keys) || 1;
  const marks = draft.keys.map((k, i) => {
    const mark = document.createElement('i');
    mark.style.left = `${(k.t / length) * 100}%`;
    mark.dataset.step = String(i);
    mark.title = `Step ${i + 1}, ${k.t}ms`;
    if (i === step) mark.className = 'on';
    if (k.fx === 'hit' || k.fx === 'slam') mark.dataset.fx = k.fx;
    return mark;
  });
  box.replaceChildren(...marks, document.createElement('b'));
}

function wireTimeline(): void {
  const box = $('timeline');
  let held: { step: number; length: number; moved: boolean } | null = null;
  box.onpointerdown = (e) => {
    const mark = (e.target as HTMLElement).closest('i');
    if (!mark) return;
    goTo(Number(mark.dataset.step));
    // the scale stays as it was at the grab, or the marker would run from the finger
    held = { step, length: moveLength(draft.keys) || 1, moved: false };
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!held || held.step === 0) return;
    const r = box.getBoundingClientRect();
    const ms = ((e.clientX - r.left) / r.width) * held.length;
    if (!held.moved && Math.abs(ms - draft.keys[held.step].t) < 20) return;
    remember(!held.moved);
    held.moved = true;
    retime(draft.keys, held.step, ms);
    time = draft.keys[held.step].t;
    drawTimeline();
  };
  box.onpointerup = box.onpointercancel = () => {
    if (held?.moved) changed();
    held = null;
  };
}

/** Puts the zoomed view on the picked man. */
function centre(): void {
  const s = stage();
  const f = sampleMove(draft.keys, draft.keys[step].t, RING)[who];
  focus = { x: s.x + f.x * s.unit, y: s.y - (f.y + 0.45) * s.unit };
}

/** Each man's middle through the whole move, with a dot at every step. */
function drawPaths(s: Stage): void {
  for (const [w, color] of [['a', '#ff6b6b'], ['d', '#6fb7ff']] as const) {
    const at = (ms: number): [number, number] => {
      const b = sampleMove(draft.keys, ms, RING)[w];
      return [s.x + b.x * s.unit, s.y - (b.y + 0.5) * s.unit];
    };
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    for (let ms = 0; ms <= moveLength(draft.keys); ms += 16) ctx.lineTo(...at(ms));
    ctx.stroke();
    draft.keys.forEach((k, i) => {
      ctx.fillStyle = i === step ? '#ffcb3d' : color;
      ctx.beginPath();
      ctx.arc(...at(k.t), (i === step ? 7 : 4) / zoom, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

const tinted = document.createElement('canvas');
/** The step after this one, washed in one colour so it is not mistaken for an earlier one. */
function drawNext(s: Stage): void {
  tinted.width = canvas.width;
  tinted.height = canvas.height;
  const t = tinted.getContext('2d')!;
  t.setTransform(ctx.getTransform());
  drawFrame(t, puppets.a, puppets.d, sampleMove(draft.keys, draft.keys[step + 1].t, RING), s);
  t.resetTransform();
  t.globalCompositeOperation = 'source-atop';
  t.fillStyle = 'rgba(80,230,255,.75)';
  t.fillRect(0, 0, tinted.width, tinted.height);
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = 0.45;
  ctx.drawImage(tinted, 0, 0);
  ctx.restore();
}

const BUILDS = ['lean', 'average', 'heavyweight', 'giant'] as const;
let builds: Array<{ a: Puppet; d: Puppet }> | null = null;

/** The same moment with both men in each body type, side by side. */
function drawBodies(ms: number): void {
  const strip = $<HTMLCanvasElement>('bodies');
  const c = strip.getContext('2d')!;
  builds ??= BUILDS.map((build) => ({
    a: makePuppet({ ...WRESTLER_TEMPLATES[0].appearance, build }),
    d: makePuppet({ ...WRESTLER_TEMPLATES[1].appearance, build }),
  }));
  const f = sampleMove(draft.keys, ms, RING);
  const wide = strip.width / BUILDS.length;
  const middle = (f.a.x + f.d.x) / 2;
  c.clearRect(0, 0, strip.width, strip.height);
  builds.forEach((pair, i) => {
    c.save();
    c.beginPath();
    c.rect(i * wide, 0, wide, strip.height);
    c.clip();
    c.fillStyle = '#cfd5e2';
    c.fillRect(i * wide, strip.height - 34, wide, 34);
    drawFrame(c, pair.a, pair.d, f, { x: i * wide + wide / 2 - middle * 90, y: strip.height - 24, unit: 90 });
    c.fillStyle = '#eef2ff';
    c.font = '18px system-ui,sans-serif';
    c.fillText(BUILDS[i], i * wide + 8, 22);
    c.restore();
  });
}

function stage(): Stage {
  const unit = canvas.height * 0.36;
  return { x: canvas.width * 0.6, y: canvas.height * 0.86, unit };
}

function drawRing(s: Stage): void {
  const [w, h] = [canvas.width, canvas.height];
  const at = (x: number) => s.x + x * s.unit;
  ctx.fillStyle = '#1b2036';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#cfd5e2';
  ctx.fillRect(0, s.y - s.unit * 0.24, w, h);
  ctx.fillStyle = '#b4bccd';
  ctx.fillRect(0, s.y - s.unit * 0.24, w, 3);
  ctx.lineWidth = 5;
  for (const [i, color] of ['#e0484d', '#f3f5fb', '#3f7fe0'].entries()) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    const y = s.y - s.unit * (0.24 + 0.62 - i * 0.19);
    ctx.moveTo(at(RING.post), y);
    ctx.lineTo(at(RING.farRope + 0.15), y);
    ctx.stroke();
  }
  ctx.fillStyle = '#5b6685';
  for (const x of [RING.post, RING.farRope + 0.15]) ctx.fillRect(at(x) - 8, s.y - s.unit * 0.9, 16, s.unit * 0.68);
}

/** Lines every tenth of a body height, with the mat itself picked out. */
function drawGrid(s: Stage): void {
  ctx.lineWidth = 1;
  const line = (x0: number, y0: number, x1: number, y1: number, strong: boolean) => {
    ctx.strokeStyle = strong ? 'rgba(255,203,61,.9)' : 'rgba(111,183,255,.3)';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  for (let i = -40; i <= 30; i++) {
    const x = s.x + (i / 10) * s.unit;
    line(x, 0, x, canvas.height, i === 0);
  }
  for (let i = -2; i <= 30; i++) {
    const y = s.y - (i / 10) * s.unit;
    line(0, y, canvas.width, y, i === 0);
  }
}

let last = 0;
let flash = 0;
function tick(now: number): void {
  const dt = Math.min(60, now - last);
  last = now;
  const end = moveLength(draft.keys) + 350;
  if (playing) {
    const [start, stop] = span();
    const was = time;
    time += dt * speed;
    if (draft.keys.some((k) => (k.fx === 'hit' || k.fx === 'slam') && k.t > was && k.t <= time)) flash = 1;
    if (time > stop || time < start) time = start;
  }
  flash = Math.max(0, flash - dt / 160);
  const s = stage();
  const f = sampleMove(draft.keys, time, RING);
  if (playing && f.index !== step) {
    step = f.index;
    for (const [i, b] of [...$('steps').children].entries()) b.classList.toggle('on', i === step);
  }
  ctx.save();
  if (flash > 0) ctx.translate((Math.random() - 0.5) * 10 * flash, (Math.random() - 0.5) * 8 * flash);
  if (zoom > 1) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-focus.x, -focus.y);
  }
  drawRing(s);
  if (grid) drawGrid(s);
  if (ghosts !== 'none' && !playing) {
    // oldest first and faintest, so the step just before reads clearest
    for (let i = ghosts === 'last' ? Math.max(0, step - 1) : 0; i < step; i++) {
      ctx.globalAlpha = 0.3 - Math.min(0.22, (step - 1 - i) * 0.05);
      drawFrame(ctx, puppets.a, puppets.d, sampleMove(draft.keys, draft.keys[i].t, RING), s);
    }
    ctx.globalAlpha = 1;
  }
  drawFrame(ctx, puppets.a, puppets.d, f, s, () => {
    if (move.group === 'weapon') drawHeldWeapon(ctx, move.name, f.a, f.w, 1, s);
  });
  if (ghostNext && !playing && step < draft.keys.length - 1) drawNext(s);
  if (showPaths) drawPaths(s);
  if (pin) {
    const b = f[pin.who];
    const [ox, oy] = offsetOf(pin, b.r, flipOf(pin.who, b));
    ctx.strokeStyle = '#ffcb3d';
    ctx.lineWidth = 3 / zoom;
    ctx.beginPath();
    ctx.arc(s.x + (b.x + ox) * s.unit, s.y - (b.y + 0.5 - oy) * s.unit, 9 / zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (showBodies) drawBodies(time);
  const playhead = $('timeline').querySelector('b');
  if (playhead) playhead.style.left = `${Math.min(100, (time / (moveLength(draft.keys) || 1)) * 100)}%`;
  $<HTMLInputElement>('scrub').value = String(Math.round((time / end) * 1000));
  $('play').textContent = playing ? 'Pause' : 'Play';
  requestAnimationFrame(tick);
}

function wire(): void {
  $<HTMLSelectElement>('move').onchange = (e) => open((e.target as HTMLSelectElement).value);
  $('play').onclick = () => {
    playing = !playing;
    if (!playing) goTo(step);
  };
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.2 : 1;
    $('speed').textContent = `Speed ${speed}x`;
  };
  $('grid').onclick = () => lit('grid', (grid = !grid));
  for (const [id, mode] of [['ghost', 'last'], ['ghost-all', 'all']] as const) {
    $(id).onclick = () => {
      ghosts = ghosts === mode ? 'none' : mode;
      lit('ghost', ghosts === 'last');
      lit('ghost-all', ghosts === 'all');
      // ghosts only show on a held step
      if (ghosts !== 'none') goTo(step);
    };
  }
  $('ghost-next').onclick = () => {
    lit('ghost-next', (ghostNext = !ghostNext));
    if (ghostNext) goTo(step);
  };
  $('paths').onclick = () => lit('paths', (showPaths = !showPaths));
  $('zoom').onclick = () => {
    zoom = zoom === 3 ? 1 : zoom + 1;
    $('zoom').textContent = `Zoom ${zoom}x`;
    lit('zoom', zoom > 1);
    centre();
  };
  $('all-bodies').onclick = () => {
    lit('all-bodies', (showBodies = !showBodies));
    $('bodies').hidden = !showBodies;
  };
  $('copy-pose').onclick = () => {
    copied = clone(draft.keys[step][who]);
    say(`Copied the ${who === 'a' ? 'attacker' : 'opponent'} from step ${step + 1}.`, 'good');
    refresh();
  };
  $('paste-pose').onclick = () => {
    if (!copied || lockedOut()) return;
    remember();
    pastePose(draft.keys[step][who], copied);
    commit();
  };
  $('pin').onclick = () => {
    if (pinning || pin?.who === who) {
      pinning = false;
      pin = null;
    } else {
      pinning = true;
      goTo(step);
      say('Tap the spot on him that should stay put.');
    }
    refresh();
  };
  $('lock').onclick = () => {
    locked = locked === who ? null : who;
    refresh();
  };
  $('later').onclick = () => lit('later', (carry = !carry));
  $('loop-from').onclick = () => {
    loop = { from: step, to: loop.to !== undefined && loop.to >= step ? loop.to : undefined };
    refresh();
  };
  $('loop-to').onclick = () => {
    loop = { from: loop.from !== undefined && loop.from <= step ? loop.from : undefined, to: step };
    playing = true;
    refresh();
  };
  $('loop-off').onclick = () => {
    loop = {};
    refresh();
  };
  wireTimeline();
  document.onkeydown = (e) => {
    if ((e.target as HTMLElement).closest('input, select, textarea')) return;
    const combo = e.ctrlKey || e.metaKey;
    const name = e.key.toLowerCase();
    if (combo && name === 'z') restore(e.shiftKey ? redo : undo, e.shiftKey ? undo : redo);
    else if (combo && name === 'y') restore(redo, undo);
    else if (combo && name === 'c') $('copy-pose').click();
    else if (combo && name === 'v') $('paste-pose').click();
    else if (e.key.startsWith('Arrow') && !combo) {
      if (lockedOut()) return e.preventDefault();
      // a run of nudges undoes in one go
      remember(!e.repeat);
      const by = e.shiftKey ? 0.05 : 0.01;
      const b = draft.keys[step][who];
      const round = (v: number) => Math.round(v * 100) / 100;
      if (e.key === 'ArrowLeft') b.x = round(b.x - by);
      if (e.key === 'ArrowRight') b.x = round(b.x + by);
      if (e.key === 'ArrowUp') b.y = round(b.y + by);
      if (e.key === 'ArrowDown') b.y = round(b.y - by);
      playing = false;
      time = draft.keys[step].t;
      commit();
    } else return;
    e.preventDefault();
  };
  $<HTMLInputElement>('scrub').oninput = (e) => {
    playing = false;
    time = (Number((e.target as HTMLInputElement).value) / 1000) * (moveLength(draft.keys) + 350);
    step = sampleMove(draft.keys, time, RING).index;
    refresh();
  };
  $('undo').onclick = () => restore(undo, redo);
  $('redo').onclick = () => restore(redo, undo);
  $('reset').onclick = () => {
    remember();
    draft = original(move);
    step = 0;
    time = 0;
    $<HTMLTextAreaElement>('note').value = '';
    changed();
    say('Back to the original. Press Save to keep it, or Undo.');
  };
  $('save').onclick = async () => {
    if (!store) return;
    const id = move.id;
    const copy = clone(draft);
    const isOriginal = JSON.stringify(copy) === JSON.stringify(original(move));
    const savedAt = new Date().toISOString();
    say('Saving…');
    try {
      await store.saveMove(id, move.name, isOriginal ? { savedAt } : { ...copy, savedAt });
      if (isOriginal) saved.delete(id);
      else saved.set(id, copy);
      if (move.id === id) changed();
      say(`Saved. ${store.where}`, 'good');
    } catch {
      say('That did not save. Your change is still here, so try again.', 'bad');
    }
  };
  $('download').onclick = async () => {
    if (!store) return;
    const link = document.createElement('a');
    // what the store holds, with its dates, so an import can tell which copy is newer
    const file = await store.load();
    link.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    link.download = 'suplex-moves.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };
  $<HTMLTextAreaElement>('note').oninput = (e) => {
    draft.note = (e.target as HTMLTextAreaElement).value;
    if (isDirty()) drafts.set(move.id, clone(draft));
    $('save').toggleAttribute('disabled', !store || !isDirty());
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ id: move.id, ...draft }));
      say('Copied.', 'good');
    } catch {
      say('Copying is blocked here. Use Save instead.', 'bad');
    }
  };
  for (const b of document.querySelectorAll<HTMLElement>('[data-who]')) {
    b.onclick = () => {
      who = b.dataset.who as 'a' | 'd';
      goTo(step);
    };
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-tab]')) {
    b.onclick = () => {
      for (const o of document.querySelectorAll<HTMLElement>('[data-tab]')) {
        o.classList.toggle('on', o === b);
        $(`tab-${o.dataset.tab}`).hidden = o !== b;
      }
    };
  }
  for (const side of ['a', 'd'] as const) {
    const select = $<HTMLSelectElement>(`look-${side}`);
    WRESTLER_TEMPLATES.slice(0, 24).forEach((w, i) => select.append(new Option(`${w.name} (${w.appearance.build})`, String(i))));
    select.value = side === 'a' ? '0' : '1';
    select.onchange = () => {
      puppets[side] = makePuppet(WRESTLER_TEMPLATES[Number(select.value)].appearance);
      refresh();
    };
  }

  let drag: { px: number; py: number; x: number; y: number } | null = null;
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const [px, py] = [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height];
    if (zoom === 1) return [px, py] as const;
    return [(px - canvas.width / 2) / zoom + focus.x, (py - canvas.height / 2) / zoom + focus.y] as const;
  };
  canvas.onpointerdown = (e) => {
    // a paused view is already centred; a playing one is centred first, so the tap lands where it looks
    if (playing) goTo(step);
    const [px, py] = point(e);
    const s = stage();
    const f = sampleMove(draft.keys, draft.keys[step].t, RING);
    if (pinning) {
      const spot = pinPoint(f[who], (px - s.x) / s.unit, (s.y - py) / s.unit, flipOf(who, f[who]));
      pin = { ...spot, who };
      pinning = false;
      say('Pinned. Tilting or turning him now goes round that spot.', 'good');
      return refresh();
    }
    const far = (b: { x: number; y: number }) => Math.hypot(px - (s.x + b.x * s.unit), py - (s.y - (b.y + 0.4) * s.unit));
    const nearest = far(f.a) <= far(f.d) ? 'a' : 'd';
    who = nearest === locked ? (nearest === 'a' ? 'd' : 'a') : nearest;
    playing = false;
    time = draft.keys[step].t;
    refresh();
    const b = draft.keys[step][who];
    drag = { px, py, x: b.x, y: b.y };
    remember();
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const [px, py] = point(e);
    const b = draft.keys[step][who];
    const to = (v: number) => Math.round((grid ? Math.round(v / GRID) * GRID : v) * 100) / 100;
    b.x = to(drag.x + (px - drag.px) / stage().unit);
    b.y = to(drag.y - (py - drag.py) / stage().unit);
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    if (!drag) return;
    const b = draft.keys[step][who];
    const still = b.x === drag.x && b.y === drag.y;
    drag = null;
    if (still) {
      undo.pop();
      return changed();
    }
    commit();
  };
}

const image = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error(src));
    i.src = src;
  });

/** Takes a saved entry into the editor. One with only a date puts the move back to its original. */
function adopt(id: string, entry: Entry): void {
  const m = ORIGINALS.get(id);
  if (!m) return;
  if (!entry.keys && !entry.rules) return void saved.delete(id);
  saved.set(id, clone({ keys: entry.keys ?? m.keys, rules: { ...m.rules, ...entry.rules }, note: entry.note ?? '' }));
}

async function loadSaves(): Promise<void> {
  try {
    const got = await openStore();
    const all = await got.load();
    for (const [id, entry] of Object.entries(all.moves)) adopt(id, newest<Entry>(EDITS[id] ?? {}, entry));
    store = got;
    say(`Ready. ${got.where}`);
    if (!drafts.has(move.id)) draft = clone(saved.get(move.id) ?? original(move));
    $<HTMLTextAreaElement>('note').value = draft.note;
    refresh();
  } catch {
    say('Your saved moves did not load, so saving is off. Reopen the page to try again.', 'bad');
  }
}

async function start(): Promise<void> {
  try {
    await Promise.all([...DOLL_ASSETS, WEAPON_ART].map(async ([key, url]) => registerDollImage(key, await image(url))));
  } catch {
    say('The wrestler art did not load. Reopen the page to try again.', 'bad');
    return;
  }
  puppets = { a: makePuppet(WRESTLER_TEMPLATES[0].appearance), d: makePuppet(WRESTLER_TEMPLATES[1].appearance) };
  try {
    for (const [id, d] of JSON.parse(localStorage.getItem(DRAFT_STORE) ?? '[]') as Array<[string, Saved]>) drafts.set(id, d);
  } catch { /* No stored drafts. */ }
  for (const [id, entry] of Object.entries(EDITS)) adopt(id, entry);
  wire();
  wireCuts();
  wirePieces();
  open(ALL_MOVES[0].id);
  requestAnimationFrame(tick);
  window.editorReady = true;
  await loadSaves();
}
void start();
