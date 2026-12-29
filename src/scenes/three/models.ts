// The 3D characters and their clips, loaded once and shared by the match stage and the map pictures.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadThree, type ThreeApi } from './threeLoader';

/** A man whose own model will not load still has a body. */
const STAND_IN = 'assets/3d/match/painted_a.glb';
export const modelUrl = (model: string): string => (model ? `assets/3d/men/${model}.glb` : STAND_IN);

export interface Models {
  api: ThreeApi;
  clips: Record<string, any>;
  model(id: string): Promise<any>;
}

let shared: Promise<Models> | null = null;

export function loadModels(): Promise<Models> {
  shared ||= (async () => {
    const api = await loadThree();
    const loader = new api.GLTFLoader();
    if (api.DRACOLoader) {
      loader.setDRACOLoader(new api.DRACOLoader().setDecoderPath('assets/3d/draco/').setDecoderConfig({ type: 'js' }));
    }
    const moves = await loader.loadAsync('assets/3d/match/wrestler.glb');
    const clips: Record<string, any> = {};
    for (const clip of moves.animations) clips[clip.name] = clip;
    const cache = new Map<string, Promise<any>>();
    const model = (id: string) => {
      let found = cache.get(id);
      if (!found) {
        found = loader
          .loadAsync(modelUrl(id))
          .catch(() => loader.loadAsync(STAND_IN))
          .then((gltf: any) => gltf.scene);
        cache.set(id, found!);
      }
      return found!;
    };
    return { api, clips, model };
  })();
  return shared;
}
