// Keeps the player out of sight until his own sheet has a body to show.
import type Phaser from 'phaser';
import { whenWrestlerTextureReady, wrestlerTextureReady } from '../../systems/characterRenderer';
import type { RovingWrestlerEntity } from './types';

export interface PlayerReadyDojo {
  player: Phaser.GameObjects.Sprite;
  playerShadow: Phaser.GameObjects.Image;
  playerName: Phaser.GameObjects.Text;
  playerReady: boolean;
}

export function showPlayerWhenReady(dojo: PlayerReadyDojo, key: string): void {
  const show = () => {
    if (!dojo.player?.active || dojo.player.texture.key !== key) return;
    dojo.playerReady = true;
    dojo.player.setVisible(true);
    dojo.playerShadow.setVisible(true);
    dojo.playerName.setVisible(true);
  };
  if (wrestlerTextureReady(key)) {
    show();
    return;
  }
  dojo.playerReady = false;
  dojo.player.setVisible(false);
  dojo.playerShadow.setVisible(false);
  dojo.playerName.setVisible(false);
  whenWrestlerTextureReady(key, show);
}

export function anyHostileToPlayer(roving: RovingWrestlerEntity[]): boolean {
  return roving.some((r) => r.ready !== false && !r.knockedOut && r.hostileTo === 'player');
}
