import { rosterMeasurements } from '../../src/scenes/three/fromFile/rosterMeasurements';
// Runs in the page: draws one outcome of a move as a row of moments, with two roster men.
import { measuredSize } from '../../src/scenes/three/fromFile/modelFit';
import { readMove } from '../../src/data/moveFile/check';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import { poseSequence, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { drawing } from './drawing.entry';
import { light } from '../../src/scenes/three/style';
import { stripMoments } from './stripReference';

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

async function strip(request: Request): Promise<string> {
  const { outcome, attacker, defender, count } = request;
  const read = readMove(request.move);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const { move } = read;
  const { models, three, clone } = await drawing(false);
  const result = move.results.find((r) => r.id === outcome);
  if (!result) throw new Error(`${move.id} has no "${outcome}" result`);
  if (!result.poses.length) throw new Error(`${move.id} has no authored ${outcome} poses`);
  const men: Men = {
    attacker: new Skeleton(three, clone(await models.model(attacker))),
    defender: new Skeleton(three, clone(await models.model(defender))),
  };

  rosterMeasurements(men.attacker, three);
  rosterMeasurements(men.defender, three);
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

  const times = stripMoments(result, count);
  const a = request.attackerSize ?? measuredSize(men.attacker);
  const d = request.defenderSize ?? measuredSize(men.defender);
  const impact = result.poses.find((p) => p.id === result.impact?.pose)?.seconds;
  const draw = poseSequence(men, (t) => momentAt(move, result, t, a, d), move.category, impact);

  const across = Math.min(4, times.length);
  const sheet = document.createElement('canvas');
  sheet.width = CELL.w * across;
  sheet.height = CELL.h * Math.ceil(times.length / across);
  const ctx = sheet.getContext('2d')!;
  times.forEach(({ at, name }, i) => {
    draw(at);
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
