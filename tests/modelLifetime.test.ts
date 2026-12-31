import { afterEach, expect, test, vi } from 'vitest';
import { BufferGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { ModelLifetime } from '../src/scenes/three/modelLifetime';
import { discardModelResources } from '../src/scenes/three/modelResources';

afterEach(() => vi.unstubAllGlobals());

test('same gym pair is warm; at the next distinct booking only the inactive gym identity retires', async () => {
  const load = vi.fn(async (id: string) => ({ id }));
  const discard = vi.fn();
  const cache = new ModelLifetime(load, discard);
  const other = await cache.model('legacy');
  cache.selectGymPair(['hero', 'first']);
  const hero = cache.model('hero');
  const first = cache.model('first');
  await Promise.all([hero, first]);
  cache.selectGymPair(['hero', 'first']);
  expect(cache.model('hero')).toBe(hero);
  expect(cache.model('first')).toBe(first);
  expect(load).toHaveBeenCalledTimes(3);
  expect(discard).not.toHaveBeenCalled();
  cache.selectGymPair(['hero', 'second']);
  expect(discard).toHaveBeenCalledExactlyOnceWith(await first, [other, await hero]);
  expect(cache.model('hero')).toBe(hero);
  await cache.model('second');
  expect(cache.model('first')).not.toBe(first);
  expect(load).toHaveBeenCalledTimes(5);
});

test('two active leases share the same parsed root; a retired root is destroyed only after both release', async () => {
  const load = vi.fn(async (id: string) => ({ id }));
  const discard = vi.fn();
  const cache = new ModelLifetime(load, discard);
  cache.selectGymPair(['hero', 'old']);
  const a = await cache.acquire('old');
  const b = await cache.acquire('old');
  expect(a.source).toBe(b.source);
  cache.selectGymPair(['hero', 'new']);
  expect(discard).not.toHaveBeenCalled();
  a.release();
  a.release();
  expect(discard).not.toHaveBeenCalled();
  b.release();
  expect(discard).toHaveBeenCalledExactlyOnceWith(a.source, []);
});

test('pending inactive load reaps on resolution; rejection never poisons later booking', async () => {
  let resolve: (value: { id: string }) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const load = vi
    .fn<(id: string) => Promise<{ id: string }>>()
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        })
    )
    .mockImplementationOnce(
      () =>
        new Promise((_r, j) => {
          reject = j;
        })
    )
    .mockImplementation(async (id) => ({ id }));
  const discard = vi.fn();
  const cache = new ModelLifetime(load, discard);
  cache.selectGymPair(['hero', 'old']);
  const pending = cache.model('old');
  cache.selectGymPair(['hero', 'new']);
  const failure = cache.acquire('new');
  resolve({ id: 'old' });
  await pending;
  expect(discard).toHaveBeenCalledExactlyOnceWith({ id: 'old' }, []);
  reject(Error('temporary fetch failure'));
  await expect(failure).rejects.toThrow('temporary');
  const retry = await cache.acquire('new');
  expect(retry.source.id).toBe('new');
  retry.release();
});

test('pending model kept again before last active lease exits must not be disposed', async () => {
  const discard = vi.fn();
  const cache = new ModelLifetime(async (id) => ({ id }), discard);
  cache.selectGymPair(['hero', 'first']);
  const active = await cache.acquire('first');
  cache.selectGymPair(['hero', 'second']);
  cache.selectGymPair(['hero', 'first']);
  active.release();
  expect(discard).not.toHaveBeenCalled();
  expect(await cache.model('first')).toBe(active.source);
});

test('source disposal never destroys geometry/material/texture/image still owned by another root', () => {
  class TestBitmap {
    close = vi.fn();
  }
  vi.stubGlobal('ImageBitmap', TestBitmap);
  const bitmap = new TestBitmap();
  const exclusiveBitmap = new TestBitmap();
  const texture = new Texture();
  texture.source.data = bitmap;
  const otherTexture = new Texture(); // distinct texture object, same decoded source image
  otherTexture.source.data = bitmap;
  const exclusiveTexture = new Texture();
  exclusiveTexture.source.data = exclusiveBitmap;
  const material = new MeshStandardMaterial({ map: texture });
  const material2 = new MeshStandardMaterial({ map: otherTexture });
  const exclusiveMaterial = new MeshStandardMaterial({ map: exclusiveTexture });
  const shared = new BufferGeometry();
  const separate = new BufferGeometry();
  const root = new Group();
  root.add(
    new Mesh(shared, material),
    new Mesh(shared, material),
    new Mesh(separate, exclusiveMaterial),
    new Mesh(shared, material2)
  );
  const active = new Group();
  active.add(new Mesh(shared, material));
  const sharedDisposed = [shared, material, texture].map((r) => vi.spyOn(r, 'dispose'));
  const removed = [separate, exclusiveMaterial, exclusiveTexture, material2, otherTexture].map((r) =>
    vi.spyOn(r, 'dispose')
  );
  discardModelResources(root, [active]);
  for (const spy of sharedDisposed) expect(spy).not.toHaveBeenCalled();
  for (const spy of removed) expect(spy).toHaveBeenCalledOnce();
  expect(bitmap.close).not.toHaveBeenCalled();
  expect(exclusiveBitmap.close).toHaveBeenCalledOnce();
  discardModelResources(active, []);
  for (const spy of sharedDisposed) expect(spy).toHaveBeenCalledOnce();
  expect(bitmap.close).toHaveBeenCalledOnce();
});
