import type Phaser from 'phaser';

export interface BalloonSpot {
  x: number;
  y: number;
  /** How far the tail sits from the middle of the balloon. */
  tail: number;
}

/** A comic speech balloon. `place` gets its size in screen pixels and says where it goes. */
export function makeBalloon(
  scene: Phaser.Scene,
  words: string,
  zoom: number,
  place: (w: number, h: number) => BalloonSpot
): Phaser.GameObjects.Container {
  const text = scene.add
    .text(0, 0, words, { fontFamily: 'ChakraPetch, sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#12162a', align: 'center', wordWrap: { width: 190 } })
    .setOrigin(0.5);
  const w = text.width + 22;
  const h = text.height + 14;
  const { x, y, tail: wanted } = place(w, h);
  const tail = Math.min(w / 2 - 16, Math.max(16 - w / 2, wanted));
  const box = scene.add.graphics();
  box.fillStyle(0xffffff, 1).lineStyle(3, 0x12162a, 1);
  box.fillRoundedRect(-w / 2, -h / 2, w, h, 9).strokeRoundedRect(-w / 2, -h / 2, w, h, 9);
  box.fillTriangle(tail - 8, h / 2 - 2, tail + 8, h / 2 - 2, tail, h / 2 + 11);
  box.lineBetween(tail - 8, h / 2, tail, h / 2 + 11).lineBetween(tail + 8, h / 2, tail, h / 2 + 11);
  return scene.add.container(x, y, [box, text]).setScale(1 / zoom);
}
