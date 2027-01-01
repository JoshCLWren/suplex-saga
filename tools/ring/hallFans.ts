import raisedArm from './raisedArm.json';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { manBytes } from '../../src/scenes/three/menPacks';
import { Poser } from '../../src/scenes/three/poser';
import type { Limb } from '../../src/scenes/three/poses';

// Bake-time cast only, from the shipped OpenGame catalogue. Fixed seats and gestures
// keep the single background deterministic. No fan model is loaded during gameplay.
const SEATS = [
  ['camille-dorleans', -1.14, 0],
  ['chiharu-mizuno', -2.03, 0],
  ['facundo-salazar', -3.09, 0],
  ['dario-montoya', 1.29, 0],
  ['celeste-broussard', 2.22, 0],
  ['daiki-morimoto', 3.46, 0],
  ['ari-wibowo', -1.55, 2],
  ['cheyenne-callahan', -2.48, 2],
  ['declan-ironwood', -3.68, 2],
  ['callum-macleod', 1.69, 2],
  ['akira-hayashi', 2.72, 2],
  ['haruto-mizuno', 3.78, 2],
  ['daichi-okada', -4.65, 1],
  ['henrik-sorensen', 4.63, 1],
  ['dante-bellini', -5.25, 3],
  ['iker-zubizarreta', 5.15, 3],
] as const;
const seated: Limb = [
  [1, -0.05, 0.1],
  [0.03, -1, 0.04],
];
const lap: Limb = [
  [0.34, -1, 0.18],
  [0.88, 0.03, -0.23],
];
const clap: Limb = [
  [0.38, -0.9, 0.24],
  [0.6, 0.68, -0.39],
];
const cheer: Limb = [
  [0.23, 0.78, 0.45],
  [0.16, 1, -0.19],
];
export async function seatHallFans(parent: THREE.Group) {
  const decoder = new DRACOLoader()
    .setDecoderPath('assets/3d/draco/')
    .setDecoderConfig({ type: 'js' })
    .setWorkerLimit(1);
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  const fans: ((frame: number) => void)[] = [];
  try {
    for (const [i, [id, x, row]] of SEATS.entries()) {
      const { scene: root } = await loader.parseAsync(await manBytes(id), '');
      const holder = new THREE.Group();
      const poser = new Poser(THREE, root, holder);
      const seat = (frame: number) => {
        holder.scale.setScalar(1);
        const beat = frame < 0 ? -1 : Math.max(0, Math.min(7, frame - (i % 3)));
        const wave = beat >= 0 && i % 3 === 1 ? (raisedArm[beat] as unknown as Limb) : undefined;
        const clapping = beat >= 1 && beat < 7 && i % 3 !== 1;
        const close = beat % 2 === 0;
        const applause: Limb = [
          [0.46, -0.65, 0.27],
          [0.42, 0.45, close ? -0.98 : -0.15],
        ];
        poser.apply({
          lean: 5 + (i % 4) * 3,
          relaxedHands: true,
          headWatch: 0.06,
          yaw: 90 - Math.sign(x) * (6 + (i % 3) * 3),
          legL: seated,
          legR: seated,
          armL: clapping ? applause : i % 5 === 0 ? clap : i % 7 === 3 ? cheer : lap,
          armR: wave ?? (clapping ? applause : i % 5 === 0 ? clap : lap),
        });
        // Place the *solved hips* on the actual bench, not the bind root or boots.
        const hip = poser.at('thigh_l').add(poser.at('thigh_r')).multiplyScalar(0.5);
        const scale = 0.83 + (i % 4) * 0.025;
        holder.position.multiplyScalar(scale);
        holder.scale.setScalar(scale);
        holder.position.add(new THREE.Vector3(x, row * 0.3 + 0.16, -3.05 - row * 0.55).sub(hip.multiplyScalar(scale)));
      };
      seat(-1);
      fans.push(seat);
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.frustumCulled = false;
          o.castShadow = true;
        }
      });
      parent.add(holder);
    }
  } finally {
    decoder.dispose();
  }
  return (frame: number) => fans.forEach((set) => set(frame));
}
