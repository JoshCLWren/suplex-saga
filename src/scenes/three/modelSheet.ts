// Fills a wrestler's sprite sheet with pictures of his 3D model, so the map shows the man who fights.
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  DOLL_FRAME_COUNT,
  DOLL_FRAME_H,
  DOLL_FRAME_W,
  DOLL_STANDING_PX,
  POSE,
  WALK_STEPS,
  dollFrameOrigin,
} from '../../systems/paperDoll';
import { noteHand } from './hands';
import { light } from './style';
import { loadModels, type Models } from './models';
import { Poser } from './poser';
import { poseFor } from './poses';

/** Crown to sole of the shared skeleton, in metres. */
const MAN_METRES = 1.85;
/** Where the soles sit in a frame, from its top. */
const FEET_Y = 220;
const PER_PIXEL = MAN_METRES / DOLL_STANDING_PX;

let renderer: any;

/** The champion's gold band round his waist, as the painted men wore it. Only paints over the man. */
function belt(poser: Poser, ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  const hips = poser.at('pelvis');
  const chest = poser.at('spine_02');
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.translate((x + DOLL_FRAME_W / 2 + hips.x / PER_PIXEL) * scale, (y + FEET_Y - hips.y / PER_PIXEL) * scale);
  ctx.rotate(Math.atan2(chest.x - hips.x, chest.y - hips.y));
  ctx.fillStyle = 'rgba(234, 186, 52, 0.92)';
  ctx.fillRect(-19 * scale, -10 * scale, 38 * scale, 7 * scale);
  ctx.restore();
}

/** Renders the man once for each picture asked for and hands each over, in order. */
function shoot(models: Models, model: any, poses: Iterable<number>, take: (pose: number, poser: Poser) => void): void {
  const { THREE, clone } = { THREE: models.api.THREE, clone: models.api.clone };
  renderer ||= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  // drawn large and shrunk into the sheet, or thin parts break up on a phone's half-size sheets
  renderer.setSize(DOLL_FRAME_W * 2, DOLL_FRAME_H * 2, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  light(THREE, scene);
  const root = clone(model);
  root.traverse((o: any) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  const holder = new THREE.Group();
  scene.add(holder);
  const poser = new Poser(THREE, root, holder);
  const half = (DOLL_FRAME_W * PER_PIXEL) / 2;
  const camera = new THREE.OrthographicCamera(
    -half,
    half,
    FEET_Y * PER_PIXEL,
    -(DOLL_FRAME_H - FEET_Y) * PER_PIXEL,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  for (const pose of poses) {
    poser.apply(poseFor(pose));
    renderer.render(scene, camera);
    take(pose, poser);
  }
}

/** Pictures a man needs to be seen at all: standing, breathing and walking. */
const FIRST: number[] = ([POSE.IDLE, POSE.STAND, POSE.WALK_1, POSE.WALK_2] as number[]).concat(
  [POSE.CYCLE, POSE.RUN, POSE.BREATH].flatMap((from) => Array.from({ length: WALK_STEPS }, (_, n) => from + n))
);
/** Pictures taken before the game gets the screen back. */
const AT_ONCE = 8;

type Job = (models: Models, model: any) => void;
const urgent: Array<[string, Job]> = [];
const later: Array<[string, Job]> = [];
let working = false;

async function work(): Promise<void> {
  if (working) return;
  working = true;
  const models = await loadModels();
  for (let next; (next = urgent.shift() ?? later.shift());) {
    const [id, job] = next;
    try {
      job(models, await models.model(id));
    } catch (error) {
      console.error('3D sprite unavailable:', error);
    }
    if (!urgent.length) for (const seen of waiting.splice(0)) seen();
    await new Promise((turn) => setTimeout(turn));
  }
  working = false;
}

const waiting: Array<() => void> = [];

/** Runs `then` once everyone asked for so far can be seen, or after a few seconds regardless. */
export function whenEveryoneIsSeen(then: () => void): void {
  if (!urgent.length) return then();
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    then();
  };
  waiting.push(once);
  setTimeout(once, 8000);
}

function inTurn(list: Array<[string, Job]>, id: string, job: Job): void {
  list.push([id, job]);
  work().catch((error) => console.error('3D models unavailable:', error));
}

/**
 * Everyone is stood up first and the rest of their pictures follow, a few at a time. `done` runs each time there
 * is something new to show.
 */
export function paintModelSheet(
  id: string,
  ctx: CanvasRenderingContext2D,
  scale: number,
  done: () => void,
  hasBelt = false
): void {
  const paint = (models: Models, model: any, poses: number[]) => {
    shoot(models, model, poses, (pose, poser) => {
      const [x, y] = dollFrameOrigin(pose);
      const [w, h] = [DOLL_FRAME_W * scale, DOLL_FRAME_H * scale];
      ctx.clearRect(x * scale, y * scale, w, h);
      ctx.drawImage(renderer.domElement, x * scale, y * scale, w, h);
      if (hasBelt) belt(poser, ctx, x, y, scale);
      const fist = poser.at('hand_r');
      noteHand(pose, fist.x / MAN_METRES, fist.y / MAN_METRES);
    });
  };
  const rest = Array.from({ length: DOLL_FRAME_COUNT }, (_, n) => n).filter((n) => !FIRST.includes(n));
  inTurn(urgent, id, (models, model) => {
    paint(models, model, FIRST);
    done();
  });
  for (let n = 0; n < rest.length; n += AT_ONCE) {
    inTurn(later, id, (models, model) => {
      paint(models, model, rest.slice(n, n + AT_ONCE));
      if (n + AT_ONCE >= rest.length) done();
    });
  }
}

const singles = new Map<string, HTMLCanvasElement | null>();

/**
 * One 3D man in one pose on an HTML canvas, his feet at (x, y), `s` canvas pixels to a sheet pixel. A picture not
 * taken yet is drawn as soon as it is.
 */
export function drawModelPose(
  ctx: CanvasRenderingContext2D,
  id: string,
  pose: number,
  x: number,
  y: number,
  s: number,
  mirrored = false
): void {
  const key = `${id}:${pose}`;
  const [w, h] = [DOLL_FRAME_W * s, DOLL_FRAME_H * s];
  const draw = (picture: HTMLCanvasElement) => {
    ctx.save();
    ctx.translate(x, y - FEET_Y * s);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(picture, -w / 2, 0, w, h);
    ctx.restore();
  };
  const ready = singles.get(key);
  if (ready) return draw(ready);
  inTurn(urgent, id, (models, model) => {
    let picture = singles.get(key);
    if (!picture) {
      picture = document.createElement('canvas');
      picture.width = DOLL_FRAME_W * 2;
      picture.height = DOLL_FRAME_H * 2;
      shoot(models, model, [pose], () => picture!.getContext('2d')!.drawImage(renderer.domElement, 0, 0));
      singles.set(key, picture);
    }
    draw(picture);
  });
}
