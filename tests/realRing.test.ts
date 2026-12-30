import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  RING_ART,
  RING_MODEL,
  RING_VIEW,
  ringProjection,
  ringCorners,
  ringRopes,
  nearRopeOpacity,
} from '../src/scenes/three/ring3d';
import { arenaArtFiles, arenaArtReady, preloadArenaArt, createArenaArt } from '../src/scenes/battle/arenaArt';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import { FRONT_ROPES_DEPTH } from '../src/scenes/battle/tuning';

const indie = ARENA_RING_BOUNDS.arena_indie;
describe('the actual training ring geometry', () => {
  it('has four posts, three taut ropes per side at three different heights, and a raised full mat', () => {
    const corners = ringCorners(),
      ropes = ringRopes();
    expect(corners).toHaveLength(4);
    expect(corners.filter((c) => c.layer === 'posts')).toHaveLength(2);
    expect(ropes).toHaveLength(12);
    for (const side of ['far', 'left', 'right', 'near']) {
      const set = ropes.filter((r) => r.side === side);
      expect(set.map((r) => r.height)).toEqual(RING_MODEL.ropeHeights);
      expect(set.every((r) => r.from[1] === r.to[1] && r.layer === (side === 'near' ? 'front' : 'base'))).toBe(true);
      for (const rope of set) {
        expect(corners.some((c) => c.x === rope.from[0] && c.z === rope.from[2])).toBe(true);
        expect(corners.some((c) => c.x === rope.to[0] && c.z === rope.to[2])).toBe(true);
      }
    }
    expect(RING_MODEL.platformHeight).toBeGreaterThan(0);
    expect(RING_MODEL.platformWidth).toBeGreaterThan(2 * RING_MODEL.postX);
    expect(RING_MODEL.platformDepth).toBeGreaterThan(2 * RING_MODEL.postZ);
  });

  it('preserves logical indie mat/depth and top turnbuckle anchors while showing perspective side ropes', () => {
    expect(ringProjection([-2, 0, 0])[0]).toBeCloseTo(indie.matLeft, 6);
    expect(ringProjection([2, 0, 0])[0]).toBeCloseTo(indie.matRight, 6);
    expect(ringProjection([0, 0, -2])[1]).toBeCloseTo(indie.matTop, 6);
    expect(ringProjection([0, 0, 2])[1]).toBeCloseTo(indie.matBottom, 6);
    const far = ringProjection([-RING_MODEL.postX, RING_MODEL.postHeight, -RING_MODEL.postZ]);
    expect(Math.abs(far[0] - indie.postX)).toBeLessThan(0.005);
    expect(Math.abs(far[1] - indie.postTopY)).toBeLessThan(0.005);
    expect(
      Math.abs(ringProjection([-RING_MODEL.postX, RING_MODEL.ropeHeights[2], -RING_MODEL.postZ])[1] - indie.topRopeY)
    ).toBeLessThan(0.005);
    const near = ringProjection([-RING_MODEL.postX, RING_MODEL.postHeight, RING_MODEL.postZ]);
    expect(near[0]).toBeLessThan(far[0]);
    expect(near[1]).toBeGreaterThan(far[1]);
    for (const c of ringCorners())
      for (const y of [-RING_MODEL.platformHeight, RING_MODEL.postHeight]) {
        const [x, sy] = ringProjection([c.x, y, c.z]);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(1);
        expect(sy).toBeGreaterThan(0);
        expect(sy).toBeLessThan(1);
      }
    // The outer visible mat extends beyond legitimate playable corners even at the foreshortened far edge.
    expect(ringProjection([-RING_MODEL.platformWidth / 2, 0, -RING_MODEL.platformDepth / 2])[0]).toBeLessThan(
      indie.matLeft
    );
  });

  it('three content-versioned immutable projections have one exact logical aspect and resolution', () => {
    for (const { file } of Object.values(RING_ART)) {
      expect(file).toMatch(/^assets\/3d\/ring\//);
      expect(existsSync(file.replace('assets/3d/ring/', 'assets/backgrounds/'))).toBe(false);
      const png = readFileSync(file);
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect(file).toContain(createHash('sha256').update(png).digest('hex').slice(0, 8));
      expect(png.readUInt32BE(16)).toBe(RING_VIEW.width * 2);
      expect(png.readUInt32BE(20)).toBe(RING_VIEW.height * 2);
    }
  });
});

describe('actual stage layer lifecycle', () => {
  it('preloads only actual ring geometry textures for a ring, never a ring for a non-ring brawl', () => {
    expect(arenaArtFiles({ areaMatchType: 'street_fight' })).toEqual([
      { key: 'arena_street', file: 'assets/backgrounds/arena_street.webp' },
    ]);
    expect(arenaArtFiles({})).toEqual(Object.values(RING_ART));
    const loaded = new Set<string>();
    const image = vi.fn((key: string) => loaded.add(key));
    const scene = { textures: { exists: (key: string) => loaded.has(key) }, load: { image } };
    Reflect.apply(preloadArenaArt, undefined, [scene, {}]);
    Reflect.apply(preloadArenaArt, undefined, [scene, {}]);
    expect(image).toHaveBeenCalledTimes(3);
    expect(Reflect.apply(arenaArtReady, undefined, [scene, {}])).toBe(true);
    loaded.delete(RING_ART.front.key);
    expect(Reflect.apply(arenaArtReady, undefined, [scene, {}])).toBe(false);
  });

  it('recreates scene-owned layer objects on a rematch, keeps front ropes/posts above fighters and fades near ropes on a pin', () => {
    const layers: Array<{ key: string; depth: number; alpha: number }> = [];
    const make = (key: string) => {
      const layer = {
        key,
        depth: 0,
        alpha: 1,
        setDepth(depth: number) {
          this.depth = depth;
          return this;
        },
        setAlpha(alpha: number) {
          this.alpha = alpha;
          return this;
        },
        setOrigin() {
          return this;
        },
      };
      layers.push(layer);
      return layer;
    };
    const scene = { match: {}, add: { image: (_x: number, _y: number, key: string) => make(key) } };
    Reflect.apply(createArenaArt, undefined, [scene]);
    const first = [...layers];
    Reflect.apply(createArenaArt, undefined, [scene]);
    expect(layers).toHaveLength(6);
    const properties = ({ key, depth, alpha }: (typeof layers)[number]) => ({ key, depth, alpha });
    expect(layers.slice(3).map(properties)).toEqual(first.map(properties));
    expect(layers[0]).not.toBe(layers[3]);
    expect(first.map((l) => l.depth)).toEqual([0, FRONT_ROPES_DEPTH, FRONT_ROPES_DEPTH + 1]);
    expect(FRONT_ROPES_DEPTH).toBeGreaterThan(1204);
    expect(first[1].alpha).toBe(nearRopeOpacity(false, 'intro'));
    expect(nearRopeOpacity(false, 'player_menu')).toBeLessThan(0.5);
    expect(nearRopeOpacity(false, 'animating')).toBeLessThan(0.2);
    expect(nearRopeOpacity(true, 'player_menu')).toBeLessThan(0.2);
    Reflect.set(scene, 'match', { areaMatchType: 'street_fight' });
    Reflect.apply(createArenaArt, undefined, [scene]);
    expect(layers.at(-1)?.key).toBe('arena_street');
    expect(Reflect.get(scene, 'frontRopes')).toBeUndefined();
  });
});
