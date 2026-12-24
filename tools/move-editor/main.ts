import { WRESTLER_TEMPLATES as ROSTER } from '../../src/data/roster';
import {
  GROUP_LABEL, moveLength, POSE_NAMES, sampleMove, STANCE_LABEL,
  type Anchor, type BodyKey, type Ease, type Fx, type Loop, type MoveGroup, type MoveKey, type MoveRules, type MoveSpec, type RingAnchors, type Stance,
} from '../../src/data/moves/format';
import { MOVES } from '../../src/data/moves';
import { DOLL_ASSETS, DOLL_FRAME_H, DOLL_FRAME_W, dollFrameOrigin, registerDollImage } from '../../src/systems/paperDoll';
import { drawHeldWeapon, WEAPON_ART } from '../../src/systems/weaponArt';
import { floorHeight } from './snap';
import { drawFrame, forgetCuts, loops, makePuppet, paintedPoints, POSE_INDEX, type Puppet, type Stage } from './puppets';

interface Saved { keys: MoveKey[]; rules: MoveRules; note: string }
interface Snap { exists: boolean; id: string; data(): Record<string, unknown> }
interface Doc { set(v: object): Promise<void>; delete(): Promise<void> }
interface Db { doc(path: string): Doc; collection(path: string): { get(): Promise<{ docs: Snap[] }> } }
declare global {
  interface Window { claude?: { use(name: string): Promise<unknown> }; editorReady?: boolean }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ALL_MOVES = [...MOVES.values()];
const WRESTLER_TEMPLATES = Object.values(ROSTER);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const RING: RingAnchors = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const DRAFT_STORE = 'suplex_move_drafts';

const saved = new Map<string, Saved>();
const drafts = new Map<string, Saved>();
let db: Db | null = null;
let move: MoveSpec = ALL_MOVES[0];
let draft: Saved = original(move);
let undo: string[] = [];
let step = 0;
let who: 'a' | 'd' = 'a';
let time = 0;
let playing = true;
let speed = 1;
let grid = false;
/** How many steps back are drawn faintly under the one being worked on. */
let ghosts: 'none' | 'last' | 'all' = 'none';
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
function slider(label: string, value: number, min: number, max: number, inc: number, unit: string, set: (v: number) => void): HTMLElement {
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
  input.onchange = () => changed();
  const nudge = (d: number) => () => {
    remember();
    set(Math.round((Number(input.value) + d * inc) * 1000) / 1000);
    changed();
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
      draft.keys[step][who].p = p;
      changed();
    }, p === current);
    const c = document.createElement('canvas');
    c.width = 136;
    c.height = 120;
    const [sx, sy] = dollFrameOrigin(POSE_INDEX[real]);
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

/** Tucks or untucks this pose for this man on every step of the move that uses it. */
function setTuck(on: boolean): void {
  const pose = draft.keys[step][who].p;
  remember();
  for (const k of draft.keys) {
    if (k[who].p !== pose) continue;
    if (on) k[who].tuck = true;
    else delete k[who].tuck;
  }
  changed();
}

function drawCut(): void {
  const c = cutCanvas.getContext('2d')!;
  c.clearRect(0, 0, cutCanvas.width, cutCanvas.height);
  const [sx, sy] = dollFrameOrigin(POSE_INDEX[shownPose()]);
  c.drawImage(puppets[who], sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, 0, 0, cutCanvas.width, cutCanvas.height);
  c.lineWidth = 3;
  c.strokeStyle = '#ffcb3d';
  c.fillStyle = 'rgba(111,183,255,.35)';
  for (const loop of [...(loops.get(shownPose()) ?? []), ...(tracing ? [tracing] : [])]) {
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

async function saveLoops(pose: string, drawn: Loop[]): Promise<void> {
  loops.set(pose, drawn);
  forgetCuts();
  drawCut();
  try {
    if (!db) throw new Error('no database');
    await db.doc(`cuts/${pose}`).set({ pose, loops: JSON.stringify(drawn) });
    say('Loop saved. Press Save to keep the move too.', 'good');
  } catch {
    say('The loop did not save. It stays until you close the page.', 'bad');
  }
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
    const pose = shownPose();
    setTuck(true);
    void saveLoops(pose, [...(loops.get(pose) ?? []), loop]);
  };
  cutCanvas.onpointercancel = () => {
    tracing = null;
    drawCut();
  };
  $('tuck').onclick = () => setTuck(!draft.keys[step][who].tuck);
  $('cut-clear').onclick = () => void saveLoops(shownPose(), []);
}

function drawFields(): void {
  const key = draft.keys[step];
  const b = key[who];
  const box = $('fields');
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.style.marginBottom = '10px';
  chips.append(
    button('Turn him around', () => { remember(); b.f = b.f === 1 ? -1 : 1; changed(); }),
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
      remember();
      b.y = Math.round(floorHeight(paintedPoints(puppets[who], shownPose()), b.r, b.f === 1 ? (who === 'a' ? 1 : -1) : who === 'a' ? -1 : 1) * 100) / 100;
      changed();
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
    slider('Left / right', b.x, -3, 3, 0.01, '', (v) => (b.x = v)),
    slider('Height', b.y, -0.3, 2, 0.01, '', (v) => (b.y = v)),
    snaps,
    slider('Tilt', b.r, -180, 180, 1, '°', (v) => (b.r = v)),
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
  $('save').toggleAttribute('disabled', !db || !isDirty());
  for (const b of document.querySelectorAll<HTMLElement>('[data-who]')) b.classList.toggle('on', b.dataset.who === who);
  drawPoses();
  drawCut();
  drawFields();
  drawRules();
  fillMoves();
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
    const was = time;
    time += dt * speed;
    if (draft.keys.some((k) => (k.fx === 'hit' || k.fx === 'slam') && k.t > was && k.t <= time)) flash = 1;
    if (time > end) time = 0;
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
  ctx.restore();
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
  const lit = (id: string, on: boolean) => {
    $(id).classList.toggle('on', on);
    $(id).setAttribute('aria-pressed', String(on));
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
  $<HTMLInputElement>('scrub').oninput = (e) => {
    playing = false;
    time = (Number((e.target as HTMLInputElement).value) / 1000) * (moveLength(draft.keys) + 350);
    step = sampleMove(draft.keys, time, RING).index;
    refresh();
  };
  $('undo').onclick = () => {
    const back = undo.pop();
    if (!back) return;
    draft = JSON.parse(back) as Saved;
    step = Math.min(step, draft.keys.length - 1);
    $<HTMLTextAreaElement>('note').value = draft.note;
    changed();
  };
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
    if (!db) return;
    const id = move.id;
    const copy = clone(draft);
    const isOriginal = JSON.stringify(copy) === JSON.stringify(original(move));
    say('Saving…');
    try {
      if (isOriginal) await db.doc(`moves/${id}`).delete();
      else await db.doc(`moves/${id}`).set({ id, name: move.name, ...copy, savedAt: new Date().toISOString() });
      if (isOriginal) saved.delete(id);
      else saved.set(id, copy);
      if (move.id === id) changed();
      say('Saved. Tell Claude to use your moves when you are ready.', 'good');
    } catch {
      say('That did not save. Your change is still here, so try again.', 'bad');
    }
  };
  $<HTMLTextAreaElement>('note').oninput = (e) => {
    draft.note = (e.target as HTMLTextAreaElement).value;
    if (isDirty()) drafts.set(move.id, clone(draft));
    $('save').toggleAttribute('disabled', !db || !isDirty());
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
    return [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height] as const;
  };
  canvas.onpointerdown = (e) => {
    const [px, py] = point(e);
    const s = stage();
    const f = sampleMove(draft.keys, draft.keys[step].t, RING);
    const far = (b: { x: number; y: number }) => Math.hypot(px - (s.x + b.x * s.unit), py - (s.y - (b.y + 0.4) * s.unit));
    who = far(f.a) <= far(f.d) ? 'a' : 'd';
    goTo(step);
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
    if (b.x === drag.x && b.y === drag.y) undo.pop();
    drag = null;
    changed();
  };
}

const image = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error(src));
    i.src = src;
  });

async function loadSaves(): Promise<void> {
  const got = (await Promise.race([
    window.claude?.use('db') ?? Promise.resolve(null),
    new Promise((r) => setTimeout(() => r(null), 12000)),
  ])) as Db | null;
  if (!got) {
    say('Saving is not available here. You can still try changes and copy them from Notes.', 'bad');
    return;
  }
  try {
    for (const d of (await got.collection('cuts').get()).docs) {
      const v = d.data();
      if (typeof v.loops === 'string') loops.set(d.id, JSON.parse(v.loops) as Loop[]);
    }
    forgetCuts();
    const all = await got.collection('moves').get();
    for (const d of all.docs) {
      const v = d.data() as unknown as Saved;
      if (Array.isArray(v.keys) && v.rules) saved.set(d.id, clone({ keys: v.keys, rules: v.rules, note: v.note ?? '' }));
    }
    db = got;
    say(saved.size ? `${saved.size} changed ${saved.size === 1 ? 'move' : 'moves'} loaded.` : 'Ready. Your changes save here.');
    if (!drafts.has(move.id)) draft = clone(saved.get(move.id) ?? draft);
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
  wire();
  wireCuts();
  open(ALL_MOVES[0].id);
  requestAnimationFrame(tick);
  window.editorReady = true;
  await loadSaves();
}
void start();
