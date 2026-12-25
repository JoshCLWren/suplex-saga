/** A posing page for the painted body parts: drag hands, feet and joints, pick each part's angle. */
import places from '../../assets/sprites/puppet/average.json';
import { add, BONES, heading, PARENT, reach, rotate, sub, VIEWS, wrap, type Bone, type Vec, type View } from './rig';

type Part = keyof typeof places;
interface BoneState { part: Part; turn: number; mirror: boolean; layer: number }
interface Man { at: [number, number]; flip: boolean; view: View; bones: Record<Bone, BoneState> }
interface Pose { men: Man[] }

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('stage');
const ctx = canvas.getContext('2d')!;
const atlases: HTMLCanvasElement[] = [];
const pivots = new Map<string, { a: Vec; b: Vec }>();
let faces: HTMLImageElement;
let backs: HTMLImageElement;

// --- where each painted part is hung ------------------------------------------------------------

/** The kind of part each bone shows. */
const KIND: Record<Bone, string> = {
  hips: 'hips', belly: 'belly', chest: 'chest', head: 'head',
  upperarmNear: 'upperarm', forearmNear: 'forearm', handNear: 'hand', upperarmFar: 'upperarm', forearmFar: 'forearm', handFar: 'hand',
  thighNear: 'thigh', shinNear: 'shin', footNear: 'foot', thighFar: 'thigh', shinFar: 'shin', footFar: 'foot',
};
const LABEL: Record<Bone, string> = {
  hips: 'Hips', belly: 'Stomach', chest: 'Chest', head: 'Head',
  upperarmNear: 'Near upper arm', forearmNear: 'Near forearm', handNear: 'Near hand',
  upperarmFar: 'Far upper arm', forearmFar: 'Far forearm', handFar: 'Far hand',
  thighNear: 'Near thigh', shinNear: 'Near shin', footNear: 'Near foot',
  thighFar: 'Far thigh', shinFar: 'Far shin', footFar: 'Far foot',
};
/** Shoulders on the chest and hip sockets on the hips, as shares of the picture: [near, far]. */
const SHOULDERS: Record<View, [Vec, Vec]> = {
  front: [[0.12, 0.45], [0.88, 0.45]], front34: [[0.16, 0.48], [0.84, 0.45]], side: [[0.4, 0.4], [0.55, 0.38]],
  back34: [[0.84, 0.48], [0.16, 0.45]], back: [[0.88, 0.45], [0.12, 0.45]],
};
const SOCKETS: Record<View, [Vec, Vec]> = {
  front: [[0.25, 0.55], [0.75, 0.55]], front34: [[0.28, 0.55], [0.72, 0.55]], side: [[0.45, 0.55], [0.58, 0.55]],
  back34: [[0.72, 0.55], [0.3, 0.55]], back: [[0.75, 0.55], [0.25, 0.55]],
};
const ANKLES: Record<string, Vec> = {
  side: [0.27, 0.16], front: [0.5, 0.14], back: [0.5, 0.14], front34: [0.33, 0.18], pointed: [0.45, 0.14],
  flexed: [0.3, 0.3], sole: [0.5, 0.14], top: [0.5, 0.14],
};

/** Finds the two joints of a part: where it hangs from, and where the next one hangs. */
function joints(name: Part): { a: Vec; b: Vec } {
  const known = pivots.get(name);
  if (known) return known;
  const [x, y, w, h] = places[name];
  const [kind, view] = name.split('/');
  const data = atlases[0].getContext('2d')!.getImageData(x, y, w, h).data;
  // middle of the paint in one row, so a slanted limb still hangs from its own centre
  const middle = (row: number): number => {
    let sum = 0, n = 0;
    for (let i = 0; i < w; i++) if (data[(Math.round(row) * w + i) * 4 + 3] > 128) { sum += i; n += 1; }
    return n ? sum / n : w / 2;
  };
  const inset = Math.min(w * 0.36, h * 0.18);
  let found: { a: Vec; b: Vec };
  if (kind === 'belly') found = { a: [w / 2, h * 0.86], b: [w / 2, h * 0.3] };
  else if (kind === 'chest') found = { a: [w / 2, h * 0.84], b: [w * (view === 'side' ? 0.55 : 0.5), h * 0.08] };
  else if (kind === 'hips') found = { a: [w / 2, h * 0.2], b: [w / 2, h * 0.2] };
  else if (kind === 'hand') found = { a: [middle(5), 7], b: [w / 2, h - 6] };
  else if (kind === 'foot') found = { a: [w * ANKLES[view][0], h * ANKLES[view][1]], b: [w * 0.9, h * 0.85] };
  else {
    const low = kind === 'shin' ? h - 16 : h - inset;
    found = { a: [middle(inset), inset], b: [middle(low), low] };
  }
  pivots.set(name, found);
  return found;
}

// --- the man ------------------------------------------------------------------------------------

/** Skeleton turns for standing easy, a little open so nothing hides. */
const STANCE: Partial<Record<Bone, number>> = {
  upperarmNear: 14, forearmNear: -18, upperarmFar: -16, forearmFar: -20, thighNear: 8, shinNear: -4, thighFar: -10, shinFar: 6,
};
const LAYERS: Record<Bone, number> = {
  upperarmFar: 10, forearmFar: 11, handFar: 12, footFar: 20, thighFar: 21, shinFar: 22,
  footNear: 30, thighNear: 31, shinNear: 32, hips: 40, belly: 45, chest: 50, head: 60, upperarmNear: 70, forearmNear: 71, handNear: 72,
};

function partFor(bone: Bone, view: View): Part {
  const kind = KIND[bone];
  if (kind === 'head') return 'neck/side';
  if (kind === 'hand') return (bone === 'handNear' ? 'hand/fist' : 'hand/relaxed') as Part;
  if (kind === 'foot') return `foot/${view === 'front34' ? 'side' : view === 'back34' ? 'back' : view}` as Part;
  if (kind === 'chest' || kind === 'hips') return `${kind}/${view}` as Part;
  if (kind === 'belly') return `belly/${view === 'back' ? 'back' : view}` as Part;
  const limb = view === 'side' ? 'outer' : view === 'back' || view === 'back34' ? 'back' : 'front';
  return `${kind}/${limb}` as Part;
}

function makeMan(x: number, flip: boolean): Man {
  const view: View = 'front34';
  const bones = Object.fromEntries(
    BONES.map((b) => [b, { part: partFor(b, view), turn: STANCE[b] ?? 0, mirror: false, layer: LAYERS[b] }])
  ) as Record<Bone, BoneState>;
  return { at: [x, 560], flip, view, bones };
}

interface Placed { pivot: Vec; angle: number; end: Vec }

/** Where every bone is, in canvas pixels, for a man drawn facing right. */
function solve(m: Man): Record<Bone, Placed> {
  const out = {} as Record<Bone, Placed>;
  const root: Vec = m.at;
  /** A point painted on a bone's part, in the world. */
  const on = (bone: Bone, local: Vec): Vec => {
    const s = m.bones[bone];
    const { a } = joints(s.part);
    const d = sub(local, a);
    return add(out[bone].pivot, rotate([s.mirror ? -d[0] : d[0], d[1]], out[bone].angle));
  };
  const share = (bone: Bone, [fx, fy]: Vec): Vec => {
    const s = m.bones[bone];
    const [, , w, h] = places[s.part];
    return on(bone, [w * fx, h * fy]);
  };
  for (const bone of BONES) {
    const s = m.bones[bone];
    const parent = PARENT[bone];
    let pivot = root;
    if (bone === 'head') pivot = on('chest', joints(m.bones.chest.part).b);
    else if (bone === 'chest') pivot = on('belly', joints(m.bones.belly.part).b);
    else if (bone.startsWith('upperarm')) pivot = share('chest', SHOULDERS[m.view][bone.endsWith('Near') ? 0 : 1]);
    else if (bone.startsWith('thigh')) pivot = share('hips', SOCKETS[m.view][bone.endsWith('Near') ? 0 : 1]);
    else if (parent) pivot = out[parent].end;
    const angle = (parent ? out[parent].angle : 0) + s.turn;
    out[bone] = { pivot, angle, end: pivot };
    if (bone !== 'head') out[bone].end = on(bone, joints(s.part).b);
    else out[bone].end = add(pivot, rotate([0, -70], angle));
  }
  return out;
}

// --- drawing ------------------------------------------------------------------------------------

let pose: Pose = { men: [makeMan(360, false)] };
let who = 0;
let picked: Bone | null = null;

function drawMan(m: Man, index: number, handles: boolean): void {
  const at = solve(m);
  ctx.save();
  // facing the other way mirrors the whole man about where he stands
  if (m.flip) { ctx.translate(m.at[0] * 2, 0); ctx.scale(-1, 1); }
  for (const bone of [...BONES].sort((p, q) => m.bones[p].layer - m.bones[q].layer)) {
    const s = m.bones[bone];
    ctx.save();
    ctx.translate(...(at[bone].pivot as [number, number]));
    ctx.rotate((at[bone].angle * Math.PI) / 180);
    if (s.mirror) ctx.scale(-1, 1);
    // the far side sits in shadow, so the two arms and legs can be told apart
    if (bone.endsWith('Far')) ctx.filter = 'brightness(0.82)';
    if (bone === 'head') {
      // the painted face, hung by the same neck point the wrestlers in the game use
      const size = 768 * 0.31;
      const behind = m.view === 'back' || m.view === 'back34';
      const [hx, hy] = behind ? [374, 590] : [420, 525];
      ctx.drawImage(behind ? backs : faces, 0, 0, 384, 384, (-hx * size) / 768, (-hy * size) / 768 + 8, size, size);
    } else {
      const [x, y, w, h] = places[s.part];
      const { a } = joints(s.part);
      ctx.drawImage(atlases[index], x, y, w, h, -a[0], -a[1], w, h);
    }
    ctx.restore();
  }
  if (handles && index === who) {
    for (const [point, , bone] of grips(m, at)) {
      ctx.beginPath();
      ctx.arc(point[0], point[1], bone === picked ? 13 : 9, 0, 7);
      ctx.fillStyle = bone === picked ? '#ffd447' : 'rgba(255,255,255,0.85)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0f1730';
      ctx.stroke();
    }
  }
  ctx.restore();
}

function draw(handles = true): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1b2036';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#39415f';
  ctx.fillRect(0, 880, canvas.width, canvas.height - 880);
  ctx.imageSmoothingQuality = 'high';
  pose.men.forEach((m, i) => i !== who && drawMan(m, i, handles));
  if (pose.men[who]) drawMan(pose.men[who], who, handles);
}

// --- dragging -----------------------------------------------------------------------------------

type Grip = 'move' | 'reach' | 'turn';
/** The dots that can be dragged: where, how, and which bone each belongs to. */
function grips(m: Man, at: Record<Bone, Placed>): Array<[Vec, Grip, Bone]> {
  const list: Array<[Vec, Grip, Bone]> = [
    [at.hips.pivot, 'move', 'hips'], [at.chest.pivot, 'turn', 'belly'], [at.head.pivot, 'turn', 'chest'], [at.head.end, 'turn', 'head'],
  ];
  for (const side of ['Near', 'Far'] as const) {
    list.push(
      [at[`forearm${side}`].pivot, 'turn', `upperarm${side}`], [at[`hand${side}`].pivot, 'reach', `forearm${side}`],
      [at[`hand${side}`].end, 'turn', `hand${side}`], [at[`shin${side}`].pivot, 'turn', `thigh${side}`],
      [at[`foot${side}`].pivot, 'reach', `shin${side}`], [at[`foot${side}`].end, 'turn', `foot${side}`]
    );
  }
  return list;
}

/** A touch, in the man's own right-facing space. */
function local(e: PointerEvent, m: Man): Vec {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) * canvas.width) / r.width;
  return [m.flip ? m.at[0] * 2 - x : x, ((e.clientY - r.top) * canvas.height) / r.height];
}

let held: { grip: Grip; bone: Bone; offset: Vec; bend: 1 | -1 } | null = null;

function press(e: PointerEvent): void {
  // the man being posed first, then any other under the finger
  const order = [who, ...pose.men.map((_, i) => i).filter((i) => i !== who)];
  for (const i of order) {
    const m = pose.men[i];
    const p = local(e, m);
    const at = solve(m);
    const near = grips(m, at)
      .map((g) => [Math.hypot(g[0][0] - p[0], g[0][1] - p[1]), g] as const)
      .sort((a, b) => a[0] - b[0])[0];
    if (near[0] > 34) continue;
    const [point, grip, bone] = near[1];
    who = i;
    picked = bone;
    // keep a knee or elbow bending the way it already does
    const root = grip === 'reach' ? at[PARENT[bone]!] : at[bone];
    const bend = grip === 'reach' && wrap(at[bone].angle - root.angle) > 0 ? -1 : 1;
    held = { grip, bone, offset: sub(point, p), bend };
    canvas.setPointerCapture(e.pointerId);
    refresh();
    return;
  }
}

function drag(e: PointerEvent): void {
  if (!held) return;
  const m = pose.men[who];
  const p = add(local(e, m), held.offset);
  const at = solve(m);
  const { bone, grip } = held;
  if (grip === 'move') m.at = [p[0], p[1]];
  else if (grip === 'turn') {
    // turn the bone so the dot follows the finger
    const from = at[bone].pivot;
    const dot = grips(m, at).find((g) => g[2] === bone && g[1] === 'turn')![0];
    m.bones[bone].turn = wrap(m.bones[bone].turn + heading(sub(p, from)) - heading(sub(dot, from)));
  } else {
    const upper = PARENT[bone]!;
    const flat = (b: Bone): Vec => rotate(sub(at[b].end, at[b].pivot), -at[b].angle);
    // the next joint is not always at the end of the upper bone, so measure to where it really is
    const [turnUpper, turnLower] = reach(at[upper].pivot, p, flat(upper), flat(bone), held.bend);
    const base = at[PARENT[upper]!]?.angle ?? 0;
    m.bones[upper].turn = wrap(turnUpper - base);
    m.bones[bone].turn = wrap(turnLower - turnUpper);
  }
  draw();
}

// --- panel --------------------------------------------------------------------------------------

function button(label: string, on: () => void, pressed = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.setAttribute('aria-pressed', String(pressed));
  b.onclick = () => { on(); refresh(); };
  return b;
}

function thumb(name: Part, pressed: boolean, on: () => void): HTMLButtonElement {
  const b = button('', on, pressed);
  const c = document.createElement('canvas');
  c.width = c.height = 120;
  const [x, y, w, h] = places[name];
  const k = Math.min(1, 116 / Math.max(w, h));
  c.getContext('2d')!.drawImage(atlases[who], x, y, w, h, 60 - (w * k) / 2, 60 - (h * k) / 2, w * k, h * k);
  b.append(c, name.split('/')[1]);
  b.title = name;
  b.className = 'thumb';
  return b;
}

/** Every painting that can go on a bone. */
function choices(bone: Bone): Part[] {
  const kind = KIND[bone];
  const extra: Record<string, string[]> = { forearm: ['elbow/bent'], thigh: ['knee/bent'] };
  if (kind === 'head') return [];
  return (Object.keys(places) as Part[]).filter((p) => p.startsWith(`${kind}/`) || (extra[kind] ?? []).includes(p));
}

function turnView(m: Man, view: View): void {
  m.view = view;
  for (const bone of BONES) {
    m.bones[bone].part = partFor(bone, view);
    m.bones[bone].mirror = false;
  }
}

function refresh(): void {
  const m = pose.men[who];
  $('men').replaceChildren(
    ...pose.men.map((_, i) => button(i ? 'Blue' : 'Red', () => (who = i), i === who)),
    button(pose.men.length > 1 ? 'Remove blue' : 'Add opponent', () => {
      if (pose.men.length > 1) pose.men.pop();
      else pose.men.push(makeMan(540, true));
      who = pose.men.length - 1;
    })
  );
  $('views').replaceChildren(
    ...VIEWS.map((v) => button({ front: 'Front', front34: '3/4', side: 'Side', back34: '3/4 back', back: 'Back' }[v], () => turnView(m, v), m.view === v)),
    button('Face other way', () => (m.flip = !m.flip), m.flip)
  );
  const s = picked ? m.bones[picked] : null;
  $('part').hidden = !s;
  $('hint').hidden = !!s;
  if (s && picked) {
    const bone = picked;
    $('part-name').textContent = LABEL[bone];
    $('variants').replaceChildren(...choices(bone).map((p) => thumb(p, s.part === p, () => (s.part = p))));
    $('tools').replaceChildren(
      button('Mirror', () => (s.mirror = !s.mirror), s.mirror),
      button('Turn left', () => (s.turn = wrap(s.turn - 5))),
      button('Turn right', () => (s.turn = wrap(s.turn + 5))),
      button('Bring forward', () => (s.layer += 15)),
      button('Send back', () => (s.layer -= 15))
    );
  }
  draw();
  localStorage.setItem('puppet_pose', JSON.stringify(pose));
  list();
}

// --- saving -------------------------------------------------------------------------------------

interface Db {
  collection(name: string): { get(): Promise<{ docs: Array<{ id: string; data(): { name: string; pose: string } }> }> };
  doc(path: string): { set(data: { name: string; pose: string }): Promise<unknown> };
}
declare global {
  interface Window { claude?: { use(name: string): Promise<unknown> } }
}
let db: Db | null = null;
let poses: Record<string, Pose> = JSON.parse(localStorage.getItem('puppet_saved') ?? '{}') as Record<string, Pose>;

/** A pose travels as text: the database takes no lists inside lists. */
async function connect(): Promise<void> {
  if (!window.claude) return;
  db = (await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 12000))])) as Db | null;
  if (!db) return;
  for (const d of (await db.collection('poses').get()).docs) poses[d.data().name] = JSON.parse(d.data().pose) as Pose;
  list();
}

async function keep(name: string): Promise<void> {
  poses = { ...poses, [name]: structuredClone(pose) };
  localStorage.setItem('puppet_saved', JSON.stringify(poses));
  list();
  try {
    await db?.doc(`poses/${name.replace(/[^\w-]+/g, '_')}`).set({ name, pose: JSON.stringify(pose) });
    $('said').textContent = db ? `Saved "${name}". Claude can see it.` : `Saved "${name}" in this browser.`;
  } catch {
    $('said').textContent = `"${name}" is saved in this browser only.`;
  }
}

function list(): void {
  $('saved').replaceChildren(
    ...Object.keys(poses).map((name) => button(name, () => { pose = structuredClone(poses[name]); who = 0; picked = null; }))
  );
}

function wirePanel(): void {
  $('save').onclick = () => {
    const name = $<HTMLInputElement>('pose-name').value.trim() || `pose ${Object.keys(poses).length + 1}`;
    $<HTMLInputElement>('pose-name').value = '';
    void keep(name);
  };
  $('reset').onclick = () => {
    pose = { men: [makeMan(360, false)] };
    who = 0;
    picked = null;
    refresh();
  };
}

/** The opponent wears blue: the painted reds are swapped. */
function recolour(source: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const x = c.getContext('2d')!;
  x.drawImage(source, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 1] < d[i] * 0.42 && d[i + 2] < d[i] * 0.45) [d[i], d[i + 2]] = [d[i + 2], d[i]];
  }
  x.putImageData(img, 0, 0);
  return c;
}

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = fail;
    i.src = src;
  });

async function main(): Promise<void> {
  const [atlas, face, back] = await Promise.all([load('average.webp'), load('faces.webp'), load('backs.webp')]);
  backs = back;
  faces = face;
  const red = document.createElement('canvas');
  red.width = atlas.width;
  red.height = atlas.height;
  red.getContext('2d', { willReadFrequently: true })!.drawImage(atlas, 0, 0);
  atlases.push(red, recolour(red));
  try {
    const kept = JSON.parse(localStorage.getItem('puppet_pose') ?? 'null') as Pose | null;
    if (kept?.men?.every((m) => BONES.every((b) => m.bones[b].part in places))) pose = kept;
  } catch { /* a pose from an older page is not worth keeping */ }
  canvas.addEventListener('pointerdown', press);
  canvas.addEventListener('pointermove', drag);
  const release = () => { if (held) { held = null; refresh(); } };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  wirePanel();
  refresh();
  await connect();
}

void main();
