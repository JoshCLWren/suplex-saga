// Renders the existing game support-sheet projection and a preview candidate
// from actual source-quality models. No new assets or runtime changes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { manBytes } from '../../src/scenes/three/menPacks';
import { Poser } from '../../src/scenes/three/poser';
import { light } from '../../src/scenes/three/style';
import { poseFor } from '../../src/scenes/three/poses';
import { matchIdlePose } from '../../src/scenes/three/matchIdlePose';
import {
  candidatePhase,
  CANDIDATE_BREATH_MS,
  CANDIDATE_TIRED_MS,
  CANDIDATE_PHASES,
  PlantedIdleCandidate,
} from '../../src/scenes/three/idleCandidate';
import { matchIdleFrame } from '../../src/scenes/battle/matchIdle';
import { SoleSurface } from '../../src/scenes/three/soleSurface';
import { DOLL_FRAME_H, DOLL_FRAME_W, POSE } from '../../src/systems/paperDoll';
import { supportAtlasMetre, SUPPORT_GROUND_PX } from '../../src/scenes/three/modelScale';

async function preview(id: string, tired: boolean) {
  const decoder = new DRACOLoader()
    .setDecoderPath('assets/3d/draco/')
    .setDecoderConfig({ type: 'js' })
    .setWorkerLimit(1);
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  const { scene: root } = await loader.parseAsync(await manBytes(id), '');
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.frustumCulled = false;
  });
  const scene = new THREE.Scene(),
    holder = new THREE.Group();
  scene.add(holder);
  light(THREE, scene);
  const poser = new Poser(THREE, root, holder),
    soles = new SoleSurface(holder);
  const candidate = new PlantedIdleCandidate(poser),
    half = DOLL_FRAME_W / 2 / supportAtlasMetre;
  const camera = new THREE.OrthographicCamera(
    -half,
    half,
    SUPPORT_GROUND_PX / supportAtlasMetre,
    -(DOLL_FRAME_H - SUPPORT_GROUND_PX) / supportAtlasMetre,
    0.1,
    20
  );
  camera.position.set(0, 0, 6);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(DOLL_FRAME_W * 2, DOLL_FRAME_H * 2, false);
  renderer.setClearColor(0x000000, 0);
  const metrics = () => {
    const p = poser.at('pelvis'),
      head = poser.at('Head'),
      neck = poser.at('neck_01');
    const coord = (name: string) => poser.at(name).toArray();
    return {
      pelvis: p.toArray(),
      head: head.toArray(),
      neck: neck.toArray(),
      leftFoot: coord('foot_l'),
      rightFoot: coord('foot_r'),
      leftKnee: coord('calf_l'),
      rightKnee: coord('calf_r'),
      leftHand: coord('hand_l'),
      rightHand: coord('hand_r'),
      leftElbow: coord('lowerarm_l'),
      rightElbow: coord('lowerarm_r'),
      torsoScreenAngle: (Math.atan2(neck.x - p.x, neck.y - p.y) * 180) / Math.PI,
      leftSole: soles.low('l'),
      rightSole: soles.low('r'),
    };
  };
  poser.apply(poseFor(POSE.IDLE));
  const base = metrics(),
    pictures: Record<string, string> = {},
    measure: Record<string, ReturnType<typeof metrics> & { reachable?: boolean }> = {};
  const shot = (key: string, reachable?: boolean) => {
    renderer.render(scene, camera);
    pictures[key] = renderer.domElement.toDataURL('image/png');
    measure[key] = { ...metrics(), reachable };
  };
  try {
    const old = new Set(Array.from({ length: 28 }, (_, i) => matchIdleFrame(i * 100, 0, tired ? 0.2 : 1, false)));
    for (const f of old) {
      poser.apply(matchIdlePose(f) ?? poseFor(f));
      shot('old-' + f);
    }
    for (let i = 0; i < CANDIDATE_PHASES; i++) {
      const phase = candidatePhase((i * (tired ? CANDIDATE_TIRED_MS : CANDIDATE_BREATH_MS)) / CANDIDATE_PHASES, tired);
      shot('new-' + i, candidate.apply(phase, tired));
    }
    return { pictures, measure, base };
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
    decoder.dispose();
  }
}
Object.assign(window, { preview });
