// Words that rise from a spot on the map and fade: damage, shouts and pick-ups.
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type FloatTextDojo = Pick<DojoScene, 'add' | 'tweens'>;

export function showOverworldFloat(dojo: FloatTextDojo, x: number, y: number, text: string, color: string): void {
  const txt = dojo.add
    .text(x, y, text, {
      fontFamily: 'ChakraPetch, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color,
      stroke: '#090b16',
      strokeThickness: 3,
    })
    .setOrigin(0.5)
    .setDepth(960);
  dojo.tweens.add({
    targets: txt,
    y: y - 34,
    alpha: 0,
    duration: 850,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });
}
