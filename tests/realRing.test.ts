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
  projectedRingMetre,
} from '../src/scenes/three/ring3d';
import { GYM } from '../src/data/arenaFile/gym';
import { arenaArtFiles, arenaArtReady, preloadArenaArt, createArenaArt } from '../src/scenes/battle/arenaArt';
import { ARENA_RING_BOUNDS, stageRingGeometry } from '../src/scenes/battle/ringGeometry';
import { FRONT_ROPES_DEPTH } from '../src/scenes/battle/tuning';
import { GOLD_TRIM, ROPE_COLOURS, STEEL, ropeColour, ropeTies, wovenCanvasPixels } from '../tools/ring/materials';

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

  it('preserves mat and depth anchors, and matches the real padded turnbuckle top', () => {
    expect(ringProjection([-2, 0, 0])[0]).toBeCloseTo(indie.matLeft, 6);
    expect(ringProjection([2, 0, 0])[0]).toBeCloseTo(indie.matRight, 6);
    expect(ringProjection([0, 0, -2])[1]).toBeCloseTo(indie.matTop, 6);
    expect(ringProjection([0, 0, 2])[1]).toBeCloseTo(indie.matBottom, 6);
    const far = ringProjection([-RING_MODEL.postX, RING_MODEL.postHeight, -RING_MODEL.postZ]);
    const pad = ringProjection([
      -RING_MODEL.postX + RING_MODEL.padInset,
      RING_MODEL.ropeHeights[2] + RING_MODEL.padTrimOffset + RING_MODEL.padTrimHeight / 2,
      -RING_MODEL.postZ + RING_MODEL.padInset,
    ]);
    expect(indie.postX).toBeCloseTo(pad[0], 6);
    expect(indie.postTopY).toBeCloseTo(pad[1], 6);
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

  it('uses the authored physical rope/pad/post heights and depth-consistent screen metres', () => {
    const { ropeHeights, postHeight, padTrimOffset, padTrimHeight } = RING_MODEL;
    expect(ropeHeights[1]).toBe(GYM.authoring.middleRope);
    expect(ropeHeights[2]).toBe(GYM.authoring.topRope);
    expect(postHeight).toBe(GYM.authoring.postHeight);
    expect(ropeHeights[2] + padTrimOffset + padTrimHeight / 2).toBeCloseTo(GYM.authoring.padTop, 10);
    const metres = [-1.7, 0, 0.75].map((depth) => projectedRingMetre(ringProjection([0, 0, depth])[1], 1000));
    expect(metres[0]).toBeLessThan(metres[1]);
    expect(metres[1]).toBeLessThan(metres[2]);
    // At the same floor depth a metre remains a metre, whether an actor or official is there.
    expect(metres[2]).toBeCloseTo((ringProjection([1, 0, 0.75])[0] - ringProjection([0, 0, 0.75])[0]) * 1000, 3);
  });

  it('projects the same ring anchors and referee depth only for real indoor gym', () => {
    const art = { left: -126.75, top: 123.375, width: 643.5, height: 482.625 };
    const mat = { left: 8, right: 382, top: 490.17, bottom: 566 };
    const g = stageRingGeometry(mat, indie, art, true, true);
    expect(g).toMatchObject(mat);
    expect(g.postLeft).toBeCloseTo(-20.11802058);
    expect(g.postRight).toBeCloseTo(410.11802058);
    expect(g.postY).toBeCloseTo(374.86768963);
    const neutral = 538.7012;
    expect(g.refereeMetreAt?.(494.7198)).toBeCloseTo(91.06256158);
    expect(g.refereeMetreAt?.(neutral)).toBeCloseTo(103.01309972);
    expect(g.nativeDepth?.floor(g.nativeDepth.at(neutral))).toBeCloseTo(neutral, 3);
    const nonGym = stageRingGeometry(mat, indie, art, true, false);
    expect(nonGym.nativeDepth?.at(neutral)).toEqual(g.nativeDepth?.at(neutral));
    expect(nonGym.interiorAt?.(neutral)).toEqual(g.interiorAt?.(neutral));
    expect(nonGym.refereeMetreAt).toBeUndefined();
    const outside = stageRingGeometry(mat, indie, art, false, false);
    expect(outside.nativeDepth).toBeUndefined();
    expect(outside.interiorAt).toBeUndefined();
    expect(outside.ropeAt).toBeUndefined();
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
    const scene = {
      match: {},
      textures: { exists: () => true },
      add: { image: (_x: number, _y: number, key: string) => make(key) },
    };
    Reflect.apply(createArenaArt, undefined, [scene]);
    const first = [...layers];
    Reflect.apply(createArenaArt, undefined, [scene]);
    expect(layers).toHaveLength(8);
    const properties = ({ key, depth, alpha }: (typeof layers)[number]) => ({ key, depth, alpha });
    expect(layers.slice(4).map(properties)).toEqual(first.map(properties));
    expect(layers[0]).not.toBe(layers[4]);
    expect(first.map((l) => l.depth)).toEqual([-1, 0, FRONT_ROPES_DEPTH, FRONT_ROPES_DEPTH + 1]);
    expect(first[0].key).toBe(RING_ART.base.key + '_venue_extension');
    expect(FRONT_ROPES_DEPTH).toBeGreaterThan(1204);
    expect(first[2].alpha).toBe(nearRopeOpacity(false, 'intro'));
    expect(nearRopeOpacity(false, 'player_menu')).toBeLessThan(0.5);
    expect(nearRopeOpacity(false, 'animating')).toBeLessThan(0.2);
    expect(nearRopeOpacity(true, 'player_menu')).toBeLessThan(0.2);
    Reflect.set(scene, 'match', { areaMatchType: 'street_fight' });
    Reflect.apply(createArenaArt, undefined, [scene]);
    expect(layers.at(-1)?.key).toBe('arena_street');
    expect(Reflect.get(scene, 'frontRopes')).toBeUndefined();
    expect(Reflect.get(scene, 'backArt')).toBeUndefined();
  });
});

describe('ported ring materials', () => {
  it('colours the ropes blue, white and red from the bottom up on every side', () => {
    expect(ROPE_COLOURS).toEqual([0x2456a6, 0xf2ead8, 0xb3202c]);
    for (const rope of ringRopes()) {
      const level = RING_MODEL.ropeHeights.findIndex((h) => h === rope.height);
      expect(ropeColour(rope.height)).toBe(ROPE_COLOURS[level]);
    }
    expect(() => ropeColour(0.6)).toThrow();
  });

  it('ties each side at three points spanning the rope stack, near ties on the front layer', () => {
    const ties = ropeTies();
    expect(ties).toHaveLength(12);
    expect(ties.filter((t) => t.layer === 'front')).toHaveLength(3);
    expect(ties.filter((t) => t.layer === 'base')).toHaveLength(9);
    for (const tie of ties) {
      expect(tie.at[1] - tie.size[1] / 2).toBeCloseTo(RING_MODEL.ropeHeights[0]);
      expect(tie.at[1] + tie.size[1] / 2).toBeCloseTo(RING_MODEL.ropeHeights[2]);
      expect(Math.abs(tie.at[0])).toBeLessThanOrEqual(RING_MODEL.postX);
      expect(Math.abs(tie.at[2])).toBeLessThanOrEqual(RING_MODEL.postZ);
    }
    // Near ties sit on the near rope plane, far ties on the far plane.
    expect(ties.filter((t) => t.layer === 'front').every((t) => t.at[2] === RING_MODEL.postZ)).toBe(true);
  });

  it('generates the same woven canvas every time, with visible weave variation', () => {
    const a = wovenCanvasPixels(64);
    const b = wovenCanvasPixels(64);
    expect(a).toEqual(b);
    const reds = new Set<number>();
    for (let i = 0; i < a.length; i += 4) {
      reds.add(a[i]);
      expect(a[i + 3]).toBe(255);
    }
    expect(reds.size).toBeGreaterThan(4);
  });

  it('keeps the gold trim and dark metal post materials', () => {
    expect(GOLD_TRIM.colour).toBe(0xc9a227);
    expect(GOLD_TRIM.metalness).toBeGreaterThan(0);
    expect(STEEL).toEqual({ colour: 0x3d434e, roughness: 0.35, metalness: 0.85 });
  });
});
