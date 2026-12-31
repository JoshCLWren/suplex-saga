import { beforeEach, expect, test, vi } from 'vitest';
import { drawing } from '../tools/moves/drawing.entry';
import { loadMen, loadModels } from '../src/scenes/three/models';

vi.mock('../src/scenes/three/models', () => ({
  loadMen: vi.fn(),
  loadModels: vi.fn(),
}));

function models() {
  const noop = vi.fn();
  return {
    api: {
      THREE: {
        Group: noop,
        Quaternion: noop,
        Scene: noop,
        WebGLRenderer: noop,
        OrthographicCamera: noop,
        GridHelper: noop,
        AnimationMixer: noop,
        LoopOnce: 1,
      },
      GLTFLoader: noop,
      clone: noop,
    },
    clips: {},
    model: noop,
    acquire: noop,
    selectGymPair: noop,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

test('typed real strip loads current wrestler assets without requesting the clip library', async () => {
  const original = models();
  vi.mocked(loadMen).mockResolvedValue(original);
  vi.mocked(loadModels).mockRejectedValue(new Error('legacy library unavailable'));
  const result = await drawing(false);
  expect(result.models).toBe(original);
  expect(loadMen).toHaveBeenCalledOnce();
  expect(loadModels).not.toHaveBeenCalled();
});

test('legacy drawing retains its original explicit clip-library route', async () => {
  const original = models();
  vi.mocked(loadModels).mockResolvedValue(original);
  const result = await drawing();
  expect(result.models).toBe(original);
  expect(loadModels).toHaveBeenCalledOnce();
  expect(loadMen).not.toHaveBeenCalled();
});
