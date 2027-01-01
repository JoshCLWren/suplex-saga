import { HALL_CROWD, seatCrowd } from './hallCrowd';
import type Phaser from 'phaser';
import type { MatchDef } from '../../types';
import type { BattleScene } from '../BattleScene';
import { RING_ART, nearRopeOpacity } from '../three/ring3d';
import { BRAWL_ART, FRONT_ROPES_DEPTH } from './tuning';
import { createGymBackdrop } from './gymBackdrop';

const INDIE_BASE = { key: 'indie_hall_ring_base', file: 'assets/3d/ring/indie-hall-ring-base-f4739779.png' };
export function ringBase(match: Pick<MatchDef, 'roadDebut'>) {
  return match.roadDebut ? INDIE_BASE : RING_ART.base;
}

export function arenaArtFiles(
  match: Pick<MatchDef, 'areaMatchType' | 'roadDebut'>
): readonly { key: string; file: string }[] {
  if (match.areaMatchType) {
    const key = BRAWL_ART[match.areaMatchType].key;
    return [{ key, file: `assets/backgrounds/${key}.webp` }];
  }
  return [ringBase(match), RING_ART.front, RING_ART.posts, ...(match.roadDebut ? [HALL_CROWD] : [])];
}

/** Static Three geometry layers are loaded once per texture manager, lazy on actual booking. */
export function preloadArenaArt(
  scene: Pick<Phaser.Scene, 'textures' | 'load'>,
  match: Pick<MatchDef, 'areaMatchType' | 'roadDebut'>
): void {
  for (const { key, file } of arenaArtFiles(match)) if (!scene.textures.exists(key)) scene.load.image(key, file);
}
export function arenaArtReady(
  scene: Pick<Phaser.Scene, 'textures'>,
  match: Pick<MatchDef, 'areaMatchType' | 'roadDebut'>
): boolean {
  return arenaArtFiles(match).every(({ key }) => scene.textures.exists(key));
}

/** Match objects are scene-owned; only immutable image textures survive shutdown/rematch. */
export function createArenaArt(
  bout: Pick<
    BattleScene,
    'match' | 'add' | 'textures' | 'bgImage' | 'backArt' | 'ropesImage' | 'backRopes' | 'frontRopes' | 'nearPosts'
  >
): void {
  // All former scene objects are replaced. No wrestling ring in an actual non-ring brawl.
  bout.backArt = undefined;
  bout.ropesImage = undefined;
  bout.backRopes = undefined;
  bout.frontRopes = undefined;
  bout.nearPosts = undefined;
  const image = (key: string, depth: number) => bout.add.image(0, 0, key).setOrigin(0.5, 0.5).setDepth(depth);
  if (bout.match.areaMatchType) {
    bout.bgImage = image(BRAWL_ART[bout.match.areaMatchType].key, 0);
    return;
  }
  const base = ringBase(bout.match);
  bout.backArt = createGymBackdrop(bout, base.key);
  bout.bgImage = image(base.key, 0);
  if (bout.match.roadDebut) seatCrowd(bout, bout.bgImage);
  bout.frontRopes = image(RING_ART.front.key, FRONT_ROPES_DEPTH).setAlpha(nearRopeOpacity(false, 'intro'));
  bout.nearPosts = image(RING_ART.posts.key, FRONT_ROPES_DEPTH + 1);
}
