// Runs in the page: draws one outcome of a move as a row of moments, with two roster men.
import { readMove } from '../../src/data/moveFile/check';
import { lengthOf, momentAt, type Size } from '../../src/data/moveFile/sample';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton, type Maths, type Node } from '../../src/scenes/three/fromFile/skeleton';
import { loadModels } from '../../src/scenes/three/models';
import { light } from '../../src/scenes/three/style';

interface Scene {
  add(thing: unknown): void;
}
interface Camera {
  position: { set(x: number, y: number, z: number): void };
  lookAt(x: number, y: number, z: number): void;
}
interface Renderer {
  domElement: HTMLCanvasElement;
  setSize(w: number, h: number): void;
  setClearColor(colour: number): void;
  render(scene: Scene, camera: Camera): void;
}
interface Drawing extends Maths {
  Scene: new () => Scene;
  WebGLRenderer: new (o: object) => Renderer;
  OrthographicCamera: new (l: number, r: number, t: number, b: number, near: number, far: number) => Camera;
  GridHelper: new (size: number, parts: number) => unknown;
}

export interface Request {
  /** As read from disk; checked before use. */
  move: unknown;
  /** Overrides what is worked out from the model. */
  attackerSize?: Size;
  defenderSize?: Size;
  outcome: string;
  attacker: string;
  defender: string;
  count: number;
}

const CELL = { w: 360, h: 320 };

const isDrawing = (value: unknown): value is Drawing =>
  typeof value === 'object' &&
  value !== null &&
  ['Group', 'Quaternion', 'Scene', 'WebGLRenderer', 'OrthographicCamera', 'GridHelper'].every(
    (name) => typeof Reflect.get(value, name) === 'function'
  );
const isNode = (value: unknown): value is Node =>
  typeof value === 'object' &&
  value !== null &&
  ['traverse', 'add', 'updateMatrixWorld'].every((name) => typeof Reflect.get(value, name) === 'function');

async function strip(request: Request): Promise<string> {
  const { outcome, attacker, defender, count } = request;
  const read = readMove(request.move);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const { move } = read;
  const models = await loadModels();
  const three: unknown = models.api.THREE;
  if (!isDrawing(three)) throw new Error('three.js is missing something this needs');
  const clone = (model: unknown): Node => {
    const copy: unknown = models.api.clone(model);
    if (!isNode(copy)) throw new Error('the model could not be copied');
    return copy;
  };
  const result = move.results.find((r) => r.id === outcome);
  if (!result) throw new Error(`${move.id} has no "${outcome}" result`);
  const men: Men = {
    attacker: new Skeleton(three, clone(await models.model(attacker))),
    defender: new Skeleton(three, clone(await models.model(defender))),
  };
  const sizeOf = (man: Skeleton): Size => (man.height() < 1.7 ? 'small' : man.height() > 2 ? 'huge' : 'medium');

  const scene = new three.Scene();
  light(three, scene);
  scene.add(men.attacker.holder);
  scene.add(men.defender.holder);
  scene.add(new three.GridHelper(6, 12));
  // seen a little from the side and above, so depth shows
  const camera = new three.OrthographicCamera(-2.2, 2.2, 2.35, -1.56, 0.1, 40);
  camera.position.set(2.5, 3, 9);
  camera.lookAt(0, 1.05, 0);
  const renderer = new three.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(CELL.w, CELL.h);
  renderer.setClearColor(0x334455);

  // the key poses, then evenly spaced moments if more cells are asked for
  const times = result.poses.map((p) => ({ at: p.seconds, name: p.id }));
  for (let i = 0; times.length < count; i++) {
    const at = (lengthOf(result) * (i + 0.5)) / (count - result.poses.length);
    times.push({ at, name: '' });
  }
  times.sort((a, b) => a.at - b.at);

  const across = Math.min(4, times.length);
  const sheet = document.createElement('canvas');
  sheet.width = CELL.w * across;
  sheet.height = CELL.h * Math.ceil(times.length / across);
  const ctx = sheet.getContext('2d')!;
  times.forEach(({ at, name }, i) => {
    const a = request.attackerSize ?? sizeOf(men.attacker);
    const d = request.defenderSize ?? sizeOf(men.defender);
    const impact = result.poses.find((p) => p.id === result.impact?.pose)?.seconds;
    poseAt(men, (t) => momentAt(move, result, t, a, d), at, move.category, impact);
    renderer.render(scene, camera);
    const [x, y] = [(i % across) * CELL.w, Math.floor(i / across) * CELL.h];
    ctx.drawImage(renderer.domElement, x, y);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${at.toFixed(2)}s ${name}`, x + 8, y + 20);
  });
  return sheet.toDataURL('image/png');
}

Object.assign(window, { strip });
