// Draws both men of a 3D move into one picture, moment by moment, for the 2D ring to show.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { STYLE } from './style';
import { loadModels } from './models';

/** Pixels of the picture to a metre of ring. */
export const PX_PER_METRE = 128;
export const PAIR_W = 832;
export const PAIR_H = 512;
/** The mat, from the bottom of the picture, in metres. */
export const PAIR_FLOOR = 0.35;
/** The men are turned this far to the viewer, so a move is not a flat cut-out. */
const TURN = (-18 * Math.PI) / 180;

interface Man {
  mixer: any;
  action: any;
  root: any;
  hips: any;
}

export interface PairScene {
  /** How long the clips run, in ms. */
  length: number;
  /** Draws that moment onto `canvas` and says how far along the ring each man's hips are, in metres. */
  draw(ms: number): { a: number; b: number };
  dispose(): void;
}

let renderer: any;

/** `defender` is left out on a miss: only the attacker swings. */
export async function pairScene(
  canvas: HTMLCanvasElement,
  move: string,
  attacker: string,
  defender: string | null
): Promise<PairScene | null> {
  const models = await loadModels();
  const { THREE, clone } = models.api as any;
  if (!models.clips[`${move}_A`] || !models.clips[`${move}_B`]) return null;
  renderer ||= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(STYLE.ambient, STYLE.background, STYLE.ambientIntensity * 1.5));
  const key = new THREE.DirectionalLight(STYLE.keyLight, STYLE.keyIntensity);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const half = PAIR_W / PX_PER_METRE / 2;
  const tall = PAIR_H / PX_PER_METRE;
  const camera = new THREE.OrthographicCamera(-half, half, tall - PAIR_FLOOR, -PAIR_FLOOR, 0.1, 30);
  camera.position.set(0, 0, 10);
  const stage = new THREE.Group();
  stage.rotation.y = TURN;
  scene.add(stage);

  const man = async (id: string, side: 'A' | 'B'): Promise<Man> => {
    const root = clone(await models.model(id));
    let hips: any;
    root.traverse((o: any) => {
      if (o.isMesh) o.frustumCulled = false;
      if (!hips && o.isBone && /hips|pelvis/i.test(o.name)) hips = o;
    });
    stage.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const action = mixer.clipAction(models.clips[`${move}_${side}`]);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    return { mixer, action, root, hips };
  };
  const a = await man(attacker, 'A');
  const b = defender === null ? null : await man(defender, 'B');
  const men = b ? [a, b] : [a];
  const at = new THREE.Vector3();

  return {
    length: Math.max(...men.map((m) => m.action.getClip().duration)) * 1000,
    draw(ms) {
      for (const m of men) {
        m.action.time = Math.min(ms / 1000, m.action.getClip().duration - 0.001);
        m.mixer.update(0);
      }
      renderer.setSize(PAIR_W, PAIR_H, false);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, PAIR_W, PAIR_H);
      ctx.drawImage(renderer.domElement, 0, 0);
      const where = (m: Man | null) => (m ? (m.hips ?? m.root).getWorldPosition(at).x : 0);
      return { a: where(a), b: where(b) };
    },
    dispose() {
      for (const m of men) m.mixer.stopAllAction();
    },
  };
}
