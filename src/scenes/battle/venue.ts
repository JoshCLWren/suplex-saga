// The place a bout is fought in: the real 3D ring for a ring match, or the
// venue painting for a brawl, which gets no ring at all.
import { createRingTextures, RING_TEXTURE_H, RING_TEXTURE_W } from '../three/ring3d';
import type { BattleScene } from '../BattleScene';

type VenueBout = Pick<
  BattleScene,
  'add' | 'bgImage' | 'frontRopes' | 'layoutArena' | 'match' | 'matchToken' | 'textures'
>;

/**
 * Ring matches layer the 3D ring around the men: back layer behind them,
 * near ropes and posts in front. The ring canvases are immutable and shared;
 * Phaser textures outlive individual scenes.
 */
export function showVenue(bout: VenueBout, artKey: string): void {
  bout.frontRopes = undefined;
  if (bout.match.areaMatchType) {
    bout.bgImage = bout.add.image(0, 0, artKey).setOrigin(0.5, 0.5).setDepth(0);
    return;
  }
  if (bout.textures.exists('ring_3d_back')) {
    bout.bgImage = bout.add.image(0, 0, 'ring_3d_back').setOrigin(0.5, 0.5).setDepth(0);
    bout.frontRopes = bout.add.image(0, 0, 'ring_3d_front').setOrigin(0.5, 0.5).setDepth(900);
    return;
  }
  const blank = document.createElement('canvas');
  blank.width = RING_TEXTURE_W;
  blank.height = RING_TEXTURE_H;
  bout.textures.addCanvas('ring_3d', blank);
  bout.bgImage = bout.add.image(0, 0, 'ring_3d').setOrigin(0.5, 0.5).setDepth(0);
  const token = bout.matchToken;
  void createRingTextures().then(({ back, front }) => {
    bout.textures.addCanvas('ring_3d_back', back);
    bout.textures.addCanvas('ring_3d_front', front);
    if (bout.matchToken !== token || !bout.bgImage.active) return;
    bout.bgImage.setTexture('ring_3d_back');
    bout.frontRopes = bout.add.image(0, 0, 'ring_3d_front').setOrigin(0.5, 0.5).setDepth(900);
    bout.layoutArena();
  });
}
