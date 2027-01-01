// Fills a wrestler's sprite sheet with pictures of his 3D model, so the map shows the man who fights.
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  DOLL_FRAME_COUNT,
  DOLL_FRAME_H,
  DOLL_FRAME_W,
  DOLL_SHEET_W,
  DOLL_SHEET_H,
  POSE,
  WALK_STEPS,
  dollFrameOrigin,
} from '../../systems/paperDoll';
import { noteHand } from './hands';
import { light } from './style';
import { loadMen, type Models } from './models';
import { Poser } from './poser';
import { poseFor } from './poses';
import { matchIdlePose, MATCH_IDLE_FRAMES } from './matchIdlePose';
import { GYM_SHEET_FRAMES, NEUTRAL_GYM_FRAMES } from './gymSheetFrames';
import { sourceQualityModel } from '../../data/sourceQualityModels';
import { loadImage } from '../../systems/loadImage';
import { releaseClonedSkins } from './cloneResources';
import { MODEL_REFERENCE_METRES, SUPPORT_GROUND_PX, supportAtlasMetre } from './modelScale';

/** Crown to sole of the shared skeleton, in metres. */
const MAN_METRES = MODEL_REFERENCE_METRES;
/** Where the soles sit in a frame, from its top. */
const FEET_Y = SUPPORT_GROUND_PX;
const PER_PIXEL = 1 / supportAtlasMetre;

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
async function shoot(
  models: Models,
  model: any,
  poses: Iterable<number>,
  take: (pose: number, poser: Poser) => void,
  valid?: () => boolean,
  gym = false
): Promise<void> {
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
  let painted = 0;
  try {
    for (const pose of poses) {
      if (valid && !valid()) return;
      poser.apply((gym ? matchIdlePose(pose) : undefined) ?? poseFor(pose));
      renderer.render(scene, camera);
      take(pose, poser);
      // Keep the game responsive between pictures; the shared renderer stays serialized in this one loop.
      if (++painted % 2 === 0) await new Promise<void>((turn) => setTimeout(turn));
    }
  } finally {
    releaseClonedSkins(root);
    renderer.renderLists.dispose();
  }
}

/** Pictures a man needs to be seen at all: standing, breathing and walking. */
const FIRST: number[] = ([POSE.IDLE, POSE.STAND, POSE.WALK_1, POSE.WALK_2] as number[]).concat(
  [POSE.CYCLE, POSE.RUN, POSE.BREATH].flatMap((from) => Array.from({ length: WALK_STEPS }, (_, n) => from + n))
);
/** Pictures taken before the game gets the screen back. */
const AT_ONCE = 8;
/** Models fetched and decoded ahead of the single WebGL painter. */
const MAX_MODEL_LOADS = 4;

interface Job {
  id: string;
  run: (models: Models, model: any) => void | Promise<void>;
  fail?: (error: unknown) => void;
  valid?: () => boolean;
}

const urgent: Job[] = [];
const later: Job[] = [];
let working = false;

const started = new Set<string>();
const loading = new Set<Promise<void>>();
let prefetching = false;
let wakePrefetch: (() => void) | null = null;

function wakeLoader(): void {
  const wake = wakePrefetch;
  wakePrefetch = null;
  wake?.();
}

function queuedIds(): string[] {
  const ids: string[] = [];
  for (const job of [...urgent, ...later]) {
    if (started.has(job.id) || ids.includes(job.id)) continue;
    if (job.valid && !job.valid()) continue;
    ids.push(job.id);
  }
  return ids;
}

/** Fetches and decodes models in parallel, bounded, while WebGL painting stays in one serial queue. */
async function prefetchModels(): Promise<void> {
  if (prefetching) return;
  prefetching = true;
  try {
    const models = await loadMen();
    for (;;) {
      for (const id of queuedIds()) {
        if (loading.size >= MAX_MODEL_LOADS) break;
        started.add(id);
        const load = models
          .model(id)
          .then(
            () => undefined,
            () => undefined
          )
          .finally(() => {
            loading.delete(load);
            wakeLoader();
          });
        loading.add(load);
      }
      if (!loading.size) {
        if (!queuedIds().length) break;
        continue;
      }
      await new Promise<void>((resolve) => {
        wakePrefetch = resolve;
      });
    }
  } catch (error) {
    console.error('3D models unavailable:', error);
  } finally {
    prefetching = false;
    wakePrefetch = null;
  }
}

function startQueues(): void {
  if (prefetching) wakeLoader();
  else void prefetchModels();
  void work().catch((error) => console.error('3D models unavailable:', error));
}

async function work(): Promise<void> {
  if (working) return;
  working = true;
  try {
    const models = await loadMen();
    for (let next; (next = urgent.shift() ?? later.shift());) {
      const job = next;
      if (job.valid && !job.valid()) continue;
      try {
        const lease = await models.acquire(job.id);
        try {
          if (!job.valid || job.valid()) await job.run(models, lease.source);
        } finally {
          lease.release();
        }
      } catch (error) {
        console.error('3D sprite unavailable:', error);
        job.fail?.(error);
      }
      await new Promise((turn) => setTimeout(turn));
    }
  } catch (error) {
    console.error('3D models unavailable:', error);
    for (const list of [urgent, later]) {
      for (const job of list.splice(0)) job.fail?.(error);
    }
  } finally {
    working = false;
  }
}

function inTurn(list: Job[], job: Job): void {
  list.push(job);
  startQueues();
}

export interface SheetPaintOptions {
  scale: number;
  /** Only render normal singles support poses, rather than the legacy world sheet. */
  gym?: boolean;
  hasBelt?: boolean;
  /** Runs after each pose has been drawn into the sheet. */
  onPose?: (pose: number) => void;
  /** Runs once the first pictures (standing, walking, breathing) are painted. */
  onReady: () => void;
  /** Runs once every picture on the sheet is painted. */
  onDone?: () => void;
  /** Runs if this sheet cannot be painted, so callers can still show a body. */
  onFail?: (error: unknown) => void;
  isValid?: () => boolean;
}

/**
 * Everyone is stood up first and the rest of their pictures follow, a few at a time. `onReady` runs once the man
 * can stand and walk; `onDone` once every pose is painted. Returns a cancel that stops queued and running poses.
 */
export function paintModelSheet(id: string, ctx: CanvasRenderingContext2D, options: SheetPaintOptions): () => void {
  const { scale, gym = false, hasBelt = false, onPose, onReady, onDone, onFail, isValid } = options;
  let cancelled = false;
  let failed = false;
  const valid = () => !cancelled && !failed && (!isValid || isValid());
  const fail = (error: unknown) => {
    if (failed) return;
    failed = true;
    onFail?.(error);
  };
  const paint = async (models: Models, model: any, poses: number[]) => {
    await shoot(
      models,
      model,
      poses,
      (pose, poser) => {
        const [x, y] = dollFrameOrigin(pose);
        const [w, h] = [DOLL_FRAME_W * scale, DOLL_FRAME_H * scale];
        ctx.clearRect(x * scale, y * scale, w, h);
        ctx.drawImage(renderer.domElement, x * scale, y * scale, w, h);
        if (hasBelt) belt(poser, ctx, x, y, scale);
        const fist = poser.at('hand_r');
        noteHand(pose, fist.x / MAN_METRES, fist.y / MAN_METRES);
        onPose?.(pose);
      },
      valid,
      gym
    );
  };
  if (gym) {
    const source = sourceQualityModel(id);
    if (source && !hasBelt) {
      void Promise.all([loadImage(source.gymSheet), loadMen().then((models) => models.model(id))])
        .then(([cache]) => {
          if (!valid()) return;
          if (cache.naturalWidth !== DOLL_SHEET_W || cache.naturalHeight !== DOLL_SHEET_H) {
            inTurn(urgent, {
              id,
              valid,
              fail,
              run: async (m, model) => {
                await paint(m, model, [...GYM_SHEET_FRAMES]);
                onReady();
              },
            });
            return;
          }
          for (const pose of GYM_SHEET_FRAMES) {
            const [x, y] = dollFrameOrigin(pose);
            const [w, h] = [DOLL_FRAME_W, DOLL_FRAME_H];
            ctx.clearRect(x * scale, y * scale, w * scale, h * scale);
            ctx.drawImage(cache, x, y, w, h, x * scale, y * scale, w * scale, h * scale);
            onPose?.(pose);
          }
          onReady();
        })
        .catch(fail);
    } else {
      inTurn(urgent, {
        id,
        valid,
        fail,
        run: async (models, model) => {
          await paint(models, model, [...GYM_SHEET_FRAMES]);
          if (valid()) onReady();
        },
      });
    }
    return () => {
      cancelled = true;
    };
  }
  const rest = Array.from({ length: DOLL_FRAME_COUNT }, (_, n) => n).filter((n) => !FIRST.includes(n));
  inTurn(urgent, {
    id,
    valid,
    fail,
    run: async (models, model) => {
      await paint(models, model, FIRST);
      if (valid()) onReady();
    },
  });
  for (let n = 0; n < rest.length; n += AT_ONCE) {
    inTurn(later, {
      id,
      valid,
      fail,
      run: async (models, model) => {
        await paint(models, model, rest.slice(n, n + AT_ONCE));
        if (valid() && n + AT_ONCE >= rest.length) onDone?.();
      },
    });
  }
  return () => {
    cancelled = true;
  };
}

/** Build the lossless gym cache from the actual game poser at the original full sheet resolution. */
export async function renderGymSheet(id: string, mode: 'all' | 'neutral' | 'rise' | 'idle' = 'all'): Promise<string> {
  const source = sourceQualityModel(id);
  if (!source) throw Error('Not a source-quality model: ' + id);
  const models = await loadMen();
  const out = document.createElement('canvas');
  out.width = DOLL_SHEET_W;
  out.height = DOLL_SHEET_H;
  const ctx = out.getContext('2d')!;
  if (mode !== 'all') ctx.drawImage(await loadImage(source.gymSheet), 0, 0);
  const groups = { all: GYM_SHEET_FRAMES, neutral: NEUTRAL_GYM_FRAMES, rise: [POSE.SIT], idle: MATCH_IDLE_FRAMES };
  const take = (pose: number) => {
    const [x, y] = dollFrameOrigin(pose);
    ctx.clearRect(x, y, DOLL_FRAME_W, DOLL_FRAME_H);
    ctx.drawImage(renderer.domElement, x, y, DOLL_FRAME_W, DOLL_FRAME_H);
  };
  const lease = await models.acquire(id);
  try {
    await shoot(models, lease.source, groups[mode], take, undefined, true);
  } finally {
    lease.release();
  }
  return out.toDataURL('image/png');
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
  inTurn(urgent, {
    id,
    run: async (models, model) => {
      let picture = singles.get(key);
      if (!picture) {
        picture = document.createElement('canvas');
        picture.width = DOLL_FRAME_W * 2;
        picture.height = DOLL_FRAME_H * 2;
        await shoot(models, model, [pose], () => picture!.getContext('2d')!.drawImage(renderer.domElement, 0, 0));
        singles.set(key, picture);
      }
      draw(picture);
    },
  });
}
