// The 3D characters and their clips, loaded once and shared by the match stage and the map pictures.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { manBytes } from './menPacks';
import type { Object3D } from 'three';
import { ModelLifetime, type ModelLease } from './modelLifetime';
import { discardModelResources } from './modelResources';
import { loadThree, type ThreeApi } from './threeLoader';

export interface Models {
  api: ThreeApi;
  clips: Record<string, any>;
  model(id: string): Promise<any>;
  acquire(id: string): Promise<ModelLease<Object3D>>;
  selectGymPair(ids: readonly string[]): void;
}

let shared: Promise<Models> | null = null;
let clipsReady: Promise<Models> | undefined;

export function loadMen(): Promise<Models> {
  shared ||= (async () => {
    const api = await loadThree();
    const loader = new api.GLTFLoader();
    if (api.DRACOLoader) {
      loader.setDRACOLoader(new api.DRACOLoader().setDecoderPath('assets/3d/draco/').setDecoderConfig({ type: 'js' }));
    }
    const lifetime = new ModelLifetime<Object3D>(
      (id) =>
        manBytes(id)
          .then((bytes) => loader.parseAsync(bytes, ''))
          .then((gltf: { scene: Object3D }) => gltf.scene),
      discardModelResources
    );
    return { api, clips: {}, model: lifetime.model, acquire: lifetime.acquire, selectGymPair: lifetime.selectGymPair };
  })().catch((error: unknown) => {
    shared = null;
    throw error;
  });
  return shared;
}

/** Only legacy clip playback and extraction need the Blender clip library. */
export function loadModels(): Promise<Models> {
  clipsReady ??= (async () => {
    const men = await loadMen();
    const loader = new men.api.GLTFLoader();
    if (men.api.DRACOLoader)
      loader.setDRACOLoader(
        new men.api.DRACOLoader().setDecoderPath('assets/3d/draco/').setDecoderConfig({ type: 'js' })
      );
    const gltf = await loader.loadAsync('assets/3d/match/wrestler.glb');
    const clips: Models['clips'] = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    return { ...men, clips };
  })().catch((error: unknown) => {
    clipsReady = undefined;
    throw error;
  });
  return clipsReady;
}
