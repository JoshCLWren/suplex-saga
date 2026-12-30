import type Phaser from 'phaser';
import { REFEREE_ASSET, REFEREE_TEXTURE, refereeFramesReady } from '../../data/refereeAsset';

/** Load the native-model pose atlas only when a battle is booked, never at title. */
export function preloadReferee(scene: Pick<Phaser.Scene, 'textures' | 'load'>): void {
  if (!scene.textures.exists(REFEREE_TEXTURE)) {
    scene.load.spritesheet(REFEREE_TEXTURE, REFEREE_ASSET.sheet, {
      frameWidth: REFEREE_ASSET.cell,
      frameHeight: REFEREE_ASSET.cell,
    });
  }
}

/** A failed or incomplete official texture is retriable, not replaced with an old painting. */
export function refereeReady(textures: Pick<Phaser.Textures.TextureManager, 'exists' | 'get' | 'remove'>): boolean {
  if (!textures.exists(REFEREE_TEXTURE)) return false;
  if (refereeFramesReady((name) => textures.get(REFEREE_TEXTURE).has(name))) return true;
  textures.remove(REFEREE_TEXTURE);
  return false;
}
