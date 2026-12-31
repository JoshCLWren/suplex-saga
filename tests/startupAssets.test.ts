import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';
import { preloadWorldArt } from '../src/scenes/dojo/worldArt';

const { loadImage } = vi.hoisted(() => ({ loadImage: vi.fn(async (url: string) => ({ src: url })) }));
vi.mock('../src/systems/loadImage', () => ({ loadImage }));
vi.mock('phaser', () => ({ default: { Scene: class {} } }));

beforeEach(() => {
  vi.resetModules();
  loadImage.mockClear();
});

test('the title only enqueues the shared weapon sprite; map assets wait until entering the legacy world', async () => {
  const { BootScene } = await import('../src/scenes/BootScene');
  const image = vi.fn(),
    spritesheet = vi.fn(),
    on = vi.fn();
  const scene = { load: { image, spritesheet, on }, textures: { exists: vi.fn(() => false) } };
  Reflect.apply(BootScene.prototype.preload, scene, []);
  expect(image).not.toHaveBeenCalled();
  expect(spritesheet).toHaveBeenCalledExactlyOnceWith('weapons', 'assets/sprites/doll/weapons.webp', {
    frameWidth: 384,
    frameHeight: 384,
  });
  expect(loadImage).not.toHaveBeenCalled();

  Reflect.apply(preloadWorldArt, undefined, [scene]);
  expect(image.mock.calls).toEqual([
    ['room_dojo', 'assets/backgrounds/room_dojo.webp'],
    ['room_arena', 'assets/backgrounds/room_arena.webp'],
    ['room_streets', 'assets/backgrounds/room_streets.webp'],
    ['room_jail', 'assets/backgrounds/room_jail.webp'],
    ['room_bank', 'assets/backgrounds/room_bank.webp'],
    ['room_grocery', 'assets/backgrounds/room_grocery.webp'],
    ['prop_ring', 'assets/sprites/prop_ring.png'],
    ['prop_heavy_bag', 'assets/sprites/prop_heavy_bag.png'],
    ['prop_squat_rack', 'assets/sprites/prop_squat_rack.png'],
    ['prop_belt', 'assets/sprites/prop_belt.png'],
  ]);
  image.mockClear();
  scene.textures.exists.mockReturnValue(true);
  Reflect.apply(preloadWorldArt, undefined, [scene]);
  expect(image).not.toHaveBeenCalled();
});

test('the title reports readiness only after its remaining shared texture exists', async () => {
  const { BootScene } = await import('../src/scenes/BootScene');
  const emit = vi.fn();
  const scene = {
    textures: { exists: (key: string): boolean => key === 'px_spark' },
    scene: { stop: vi.fn() },
    game: { events: { emit } },
  };
  Reflect.apply(BootScene.prototype.create, scene, []);
  expect(scene.scene.stop).toHaveBeenCalledOnce();
  expect(emit).toHaveBeenCalledExactlyOnceWith('assets-failed');
  emit.mockClear();
  scene.textures.exists = () => true;
  Reflect.apply(BootScene.prototype.create, scene, []);
  expect(emit).toHaveBeenCalledExactlyOnceWith('assets-ready');
});

test('painted legacy layers do not fetch at import, share concurrent load and retry only missing layers', async () => {
  const { loadDollArt } = await import('../src/systems/dollArt');
  const { DOLL_ASSETS, dollReady } = await import('../src/systems/paperDoll');
  expect(loadImage).not.toHaveBeenCalled();
  expect(dollReady()).toBe(false);
  loadImage.mockRejectedValueOnce(Error('temporary connection failure'));
  const first = loadDollArt();
  expect(loadDollArt()).toBe(first);
  await expect(first).rejects.toThrow('temporary connection failure');
  expect(dollReady()).toBe(false);
  expect(loadImage).toHaveBeenCalledTimes(DOLL_ASSETS.length);
  await loadDollArt();
  expect(dollReady()).toBe(true);
  expect(loadImage).toHaveBeenCalledTimes(DOLL_ASSETS.length + 1);
  expect(loadImage).toHaveBeenLastCalledWith(DOLL_ASSETS[0][1]);
  await loadDollArt();
  expect(loadImage).toHaveBeenCalledTimes(DOLL_ASSETS.length + 1);
});

test('the actual production build CLI minifies executable bundled moves without mangling names or emitting maps', async () => {
  // Keep the fixture beneath this checkout so the unmodified CLI resolves the project's installed esbuild.
  const root = await mkdtemp(join(process.cwd(), '.suplex-production-build-'));
  try {
    for (const dir of ['src', 'moves', 'scripts']) await mkdir(join(root, dir));
    for (const file of ['build.mjs', 'move-bundle.mjs'])
      await copyFile(join(process.cwd(), 'scripts', file), join(root, 'scripts', file));
    await writeFile(
      join(root, 'src/main.ts'),
      "import moves from 'suplex:move-folder'; function namedFixture() { return 1 + 2; } console.log(JSON.stringify(moves), namedFixture.name, namedFixture());"
    );
    await writeFile(join(root, 'moves/fixture.json'), '{"name":"Fixture"}');
    execFileSync(process.execPath, [join(root, 'scripts/build.mjs')], { cwd: root, stdio: 'pipe' });
    expect(await readdir(join(root, 'dist'))).toEqual(['bundle.js']);
    const code = await readFile(join(root, 'dist/bundle.js'), 'utf8');
    expect(code).not.toContain('sourceMappingURL');
    expect(code).toContain('function namedFixture(){return 3}');
    expect(code).not.toMatch(/\n +/);
    expect(execFileSync(process.execPath, [join(root, 'dist/bundle.js')], { encoding: 'utf8' }).trim()).toBe(
      '[["fixture.json",{"name":"Fixture"}]] namedFixture 3'
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
