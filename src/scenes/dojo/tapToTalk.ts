// Lets a person on the map who is not a wrestler answer when you tap him (#180).
import Phaser from 'phaser';
import { gameState } from '../../systems/gameState';
import { say } from './encounters';
import type { DojoScene } from '../DojoScene';

export function tapToTalk(scene: Phaser.Scene, who: Phaser.GameObjects.Sprite, words: () => string): void {
  const { width: w, height: h } = who;
  // the man fills only the middle of his picture
  who.setInteractive({
    hitArea: new Phaser.Geom.Rectangle(w * 0.3, h * 0.2, w * 0.4, h * 0.75),
    hitAreaCallback: Phaser.Geom.Rectangle.Contains,
    useHandCursor: true,
  });
  who.on(
    'pointerdown',
    (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      const dojo = scene as DojoScene;
      if (dojo.modalOpen || gameState.screen !== 'playing') return;
      // a wrestler standing in the same spot keeps the tap
      const at = dojo.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const rover = dojo.rovingWrestlers.some(
        (r) =>
          r.ready !== false &&
          !r.knockedOut &&
          Phaser.Math.Distance.Between(at.x, at.y, r.sprite.x, r.sprite.y - 44 * dojo.people) <= 48
      );
      if (rover) return;
      // otherwise you stay where you are and hear him out
      event.stopPropagation();
      say(dojo, who, words(), 2200);
    }
  );
}
