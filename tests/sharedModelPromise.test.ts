import { expect, test, vi } from 'vitest';
const { manBytes, parseAsync } = vi.hoisted(() => ({ manBytes: vi.fn(), parseAsync: vi.fn() }));
vi.mock('../src/scenes/three/menPacks', () => ({ manBytes }));
vi.mock('../src/scenes/three/threeLoader', () => ({
  loadThree: async () => ({
    GLTFLoader: class {
      parseAsync = parseAsync;
    },
  }),
}));
import { loadMen } from '../src/scenes/three/models';

test('early warm and subsequent fighter preparation join the actual shared model promise, decode once', async () => {
  const source = { id: 'source' };
  let finish: (value: ArrayBuffer) => void = () => {};
  manBytes.mockReturnValueOnce(
    new Promise<ArrayBuffer>((resolve) => {
      finish = resolve;
    })
  );
  parseAsync.mockResolvedValueOnce({ scene: source });
  const warm = (await loadMen()).model('kojiro-sakamoto');
  const needed = (await loadMen()).model('kojiro-sakamoto');
  expect(warm).toBe(needed);
  expect(manBytes).toHaveBeenCalledExactlyOnceWith('kojiro-sakamoto');
  finish(new ArrayBuffer(4));
  await expect(needed).resolves.toBe(source);
  expect(parseAsync).toHaveBeenCalledOnce();
  expect((await loadMen()).model('kojiro-sakamoto')).toBe(warm);
});

test('an early rejected model attempt does not poison the authoritative later request', async () => {
  const source = { id: 'retry' };
  manBytes.mockRejectedValueOnce(Error('temporary failure')).mockResolvedValueOnce(new ArrayBuffer(4));
  parseAsync.mockResolvedValueOnce({ scene: source });
  const models = await loadMen();
  const failed = models.model('tane-whakatau');
  await expect(failed).rejects.toThrow('temporary failure');
  const retry = models.model('tane-whakatau');
  expect(retry).not.toBe(failed);
  await expect(retry).resolves.toBe(source);
});
