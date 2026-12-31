// The 3D characters and their clips, loaded once and shared by the match stage and the map pictures.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { manBytes } from './menPacks';
import { loadThree, type ThreeApi } from './threeLoader';

export interface Models {
  api: ThreeApi;
  clips: Record<string, any>;
  model(id: string): Promise<any>;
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
    const cache = new Map<string, Promise<any>>();
    const model = (id: string) => {
      if (!id) throw new Error('no model id');
      let found = cache.get(id);
      if (!found) {
        found = manBytes(id)
          .then((bytes) => loader.parseAsync(bytes, ''))
          .then((gltf: any) => gltf.scene)
          .catch((error: unknown) => {
            cache.delete(id);
            throw error;
          });
        cache.set(id, found!);
      }
      return found!;
    };
    return { api, clips: {}, model };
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
