import type Phaser from 'phaser';
import type { MatchDef } from '../../types';

/** Legacy supermarket-only sheets never belong in an ordinary singles booking. Keep the
 * existing Reaper effect available for Supernatural fighters in any supported match. */
export function preloadMatchExtras(
  scene: Pick<Phaser.Scene, 'textures' | 'load'>,
  match: Pick<MatchDef, 'areaMatchType'>
): void {
  const sheet = (key: string, size: number) => {
    if (!scene.textures.exists(key))
      scene.load.spritesheet(key, `assets/sprites/doll/${key}.webp`, { frameWidth: size, frameHeight: size });
  };
  sheet('reaper', 384);
  if (match.areaMatchType === 'supermarket_brawl') {
    sheet('clerk_mop', 384);
    sheet('food', 192);
  }
}
