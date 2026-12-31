// The one place the pages take three.js and the models from their untyped loader, checking what they use.
import type { Maths, Node } from '../../src/scenes/three/fromFile/skeleton';
import { loadMen, loadModels, type Models } from '../../src/scenes/three/models';

interface Scene {
  add(thing: unknown): void;
}
interface Camera {
  position: { set(x: number, y: number, z: number): void };
  lookAt(x: number, y: number, z: number): void;
}
interface Renderer {
  domElement: HTMLCanvasElement;
  setSize(w: number, h: number): void;
  setClearColor(colour: number): void;
  render(scene: Scene, camera: Camera): void;
}
interface Action {
  time: number;
  clampWhenFinished: boolean;
  setLoop(how: unknown, times: number): void;
  play(): void;
}
interface Mixer {
  clipAction(clip: unknown): Action;
  update(seconds: number): void;
}
export interface Drawing extends Maths {
  Scene: new () => Scene;
  WebGLRenderer: new (o: object) => Renderer;
  OrthographicCamera: new (l: number, r: number, t: number, b: number, near: number, far: number) => Camera;
  GridHelper: new (size: number, parts: number) => unknown;
  AnimationMixer: new (root: Node) => Mixer;
  LoopOnce: number;
}
export interface Clip {
  duration: number;
}

const has = (value: unknown, names: string[]): boolean =>
  typeof value === 'object' && value !== null && names.every((n) => typeof Reflect.get(value, n) === 'function');

const isDrawing = (value: unknown): value is Drawing =>
  has(value, ['Group', 'Quaternion', 'Scene', 'WebGLRenderer', 'OrthographicCamera', 'GridHelper', 'AnimationMixer']) &&
  typeof value === 'object' &&
  value !== null &&
  typeof Reflect.get(value, 'LoopOnce') === 'number';
const isNode = (value: unknown): value is Node => has(value, ['traverse', 'add', 'updateMatrixWorld']);
const isClip = (value: unknown): value is Clip =>
  typeof value === 'object' && value !== null && typeof Reflect.get(value, 'duration') === 'number';

export async function drawing(includeClips = true): Promise<{
  models: Models;
  three: Drawing;
  clone: (model: unknown) => Node;
  clip: (name: string) => Clip;
}> {
  const models = await (includeClips ? loadModels() : loadMen());
  const three: unknown = models.api.THREE;
  if (!isDrawing(three)) throw new Error('three.js is missing something this needs');
  const clone = (model: unknown): Node => {
    const copy: unknown = models.api.clone(model);
    if (!isNode(copy)) throw new Error('the model could not be copied');
    return copy;
  };
  const clip = (name: string): Clip => {
    const found: unknown = models.clips[name];
    if (!isClip(found)) throw new Error(`no animation called ${name}`);
    return found;
  };
  return { models, three, clone, clip };
}
