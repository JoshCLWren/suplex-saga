import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadThree } from '../src/scenes/three/threeLoader';

test('pinned Three runtime is available without a window event or network module', async () => {
  const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
  const api = await loadThree();
  expect(api.THREE.REVISION).toBe(packageJson.devDependencies.three.split('.')[1]);
  expect(typeof api.GLTFLoader).toBe('function');
  expect(typeof api.DRACOLoader).toBe('function');
  expect(typeof api.clone).toBe('function');
  expect(readFileSync('index.html', 'utf8')).not.toContain('cdn.jsdelivr.net/npm/three');
});
