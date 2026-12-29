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
import { STYLE } from './style';
import { loadModels, type Models } from './models';

/** Crown to sole of the shared skeleton, in metres. */
const MAN_METRES = 1.85;
/** Where the soles sit in a frame, from its top. */
const FEET_Y = 220;

/** Which moment of which clip stands for a sprite pose. */
export function clipForPose(pose: number): [clip: string, at: number] {
  const within = (first: number) => pose >= first && pose < first + WALK_STEPS;
  if (within(POSE.CYCLE)) return ['Walk_Loop', (pose - POSE.CYCLE) / WALK_STEPS];
  if (within(POSE.RUN)) return ['Walk_Loop', (pose - POSE.RUN) / WALK_STEPS];
  if (within(POSE.BREATH)) return ['Idle_Loop', (pose - POSE.BREATH) / WALK_STEPS];
  if (pose === POSE.WALK_1) return ['Walk_Loop', 0.25];
  if (pose === POSE.WALK_2) return ['Walk_Loop', 0.75];
  if (pose === POSE.STRIKE || pose === POSE.KICK || pose === POSE.CLOTHESLINE || pose === POSE.SWING)
    return ['Punch_Jab', 0.4];
  if (pose === POSE.HURT) return ['Hit_Chest', 0.4];
  if (pose === POSE.FLAT || pose === POSE.FLAT + 1) return ['Death01', 1];
  if (pose === POSE.SIT || pose === POSE.SIT_PULL || pose === POSE.DRINK) return ['Sitting_Enter', 1];
  if (pose === POSE.AIRBORNE || pose === POSE.THROWN) return ['Jump_Loop', 0];
  return ['Idle_Loop', 0];
}

let renderer: any;
let queue: Promise<void> = Promise.resolve();

function shoot(models: Models, model: any, ctx: CanvasRenderingContext2D, scale: number): void {
  const { THREE, clone } = { THREE: models.api.THREE, clone: models.api.clone };
  renderer ||= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  // drawn large and shrunk into the sheet, or thin parts break up on a phone's half-size sheets
  renderer.setSize(DOLL_FRAME_W * 2, DOLL_FRAME_H * 2, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(STYLE.ambient, STYLE.background, STYLE.ambientIntensity * 1.5));
  ctx.imageSmoothingQuality = 'high';
  const key = new THREE.DirectionalLight(STYLE.keyLight, STYLE.keyIntensity);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const root = clone(model);
  root.traverse((o: any) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  scene.add(root);
  const perPixel = MAN_METRES / DOLL_STANDING_PX;
  const half = (DOLL_FRAME_W * perPixel) / 2;
  const camera = new THREE.OrthographicCamera(
    -half,
    half,
    FEET_Y * perPixel,
    -(DOLL_FRAME_H - FEET_Y) * perPixel,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const mixer = new THREE.AnimationMixer(root);
  for (let pose = 0; pose < DOLL_FRAME_COUNT; pose++) {
    const [name, at] = clipForPose(pose);
    const clip = models.clips[name];
    if (!clip) continue;
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.play();
    mixer.setTime(Math.min(clip.duration * at, clip.duration - 0.001));
    renderer.render(scene, camera);
    const [x, y] = dollFrameOrigin(pose);
    ctx.clearRect(x * scale, y * scale, DOLL_FRAME_W * scale, DOLL_FRAME_H * scale);
    ctx.drawImage(renderer.domElement, x * scale, y * scale, DOLL_FRAME_W * scale, DOLL_FRAME_H * scale);
  }
}

/** One sheet at a time; `done` runs once the pictures are on it. */
export function paintModelSheet(id: string, ctx: CanvasRenderingContext2D, scale: number, done: () => void): void {
  queue = queue
    .then(async () => {
      const models = await loadModels();
      shoot(models, await models.model(id), ctx, scale);
      done();
    })
    .catch((error) => console.error('3D sprite unavailable:', error));
}
