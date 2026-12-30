import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildRing, RING_SPEC } from '../src/scenes/three/ring3d';

function names(layer: 'back' | 'front'): string[] {
  const found: string[] = [];
  buildRing(THREE, layer).traverse((object: { name: string }) => found.push(object.name));
  return found;
}

describe('the 3D ring', () => {
  it('is a real 20ft ring scaled to a 1.85m man', () => {
    expect(RING_SPEC.ropeHalf * 2).toBeCloseTo(6.1, 1);
    expect(RING_SPEC.ropeHeights).toHaveLength(3);
    // Top rope at chest height, posts above it, platform about waist high.
    expect(RING_SPEC.ropeHeights[2]).toBeGreaterThan(1.2);
    expect(RING_SPEC.ropeHeights[2]).toBeLessThan(1.85 * 0.75);
    expect(RING_SPEC.postTop).toBeGreaterThan(RING_SPEC.ropeHeights[2]);
    expect(RING_SPEC.platformHalf).toBeGreaterThan(RING_SPEC.postAt);
    expect(RING_SPEC.postAt).toBeGreaterThan(RING_SPEC.ropeHalf);
  });

  it('builds mat, apron and platform behind the men', () => {
    const back = names('back');
    expect(back).toContain('mat');
    expect(back).toContain('apron');
    expect(back).toContain('platform');
    expect(back.filter((name) => name === 'post')).toHaveLength(2);
    expect(back.filter((name) => name === 'turnbuckle-pad')).toHaveLength(2);
  });

  it('puts three taut ropes on every side, near side in the front layer', () => {
    const back = names('back');
    const front = names('front');
    for (const side of ['far', 'left', 'right']) {
      for (let level = 0; level < 3; level++) expect(back).toContain(`rope-${side}-${level}`);
    }
    for (let level = 0; level < 3; level++) expect(front).toContain(`rope-near-${level}`);
    expect(back.some((name) => name.startsWith('rope-near'))).toBe(false);
    expect(front).not.toContain('mat');
    expect(front.filter((name) => name === 'post')).toHaveLength(2);
    expect(front.filter((name) => name === 'turnbuckle-pad')).toHaveLength(2);
  });
});
