import type { GameObjects } from 'phaser';
import { reducedImpactMotion } from '../../systems/impact';

export const HALL_CROWD = {
  key: 'indie_hall_reactions',
  file: 'assets/3d/ring/indie-hall-ring-reactions-ac643efd.webp',
};
type Cue = 'impact' | 'taunt' | 'finish';
// Each sequence starts and settles; there is no timer or ongoing movement while idle.
const frames = {
  impact: [0, 1, 2, 3, 4, 6, 7],
  taunt: [0, 1, 2, 3, 4, 5, 6, 7],
  finish: [0, 1, 2, 3, 4, 5, 4, 5, 4, 5, 6, 7],
} as const;
const stepMs = { impact: 85, taunt: 110, finish: 115 } as const;
const priority = { impact: 1, taunt: 2, finish: 3 } as const;
export function crowdFrame(cue: Cue, elapsed: number) {
  return elapsed >= 0 ? (frames[cue][Math.floor(elapsed / stepMs[cue])] ?? null) : null;
}
const reactions = new WeakMap<object, (cue: Cue) => void>();
export function reactCrowd(bout: object, cue: Cue) {
  reactions.get(bout)?.(cue);
}
export function seatCrowd(bout: object, base: GameObjects.Image) {
  const scene = base.scene;
  if (!scene?.textures.exists(HALL_CROWD.key)) return;
  const tex = scene.textures.get(HALL_CROWD.key),
    w = 560,
    h = 206,
    top = 285;
  for (let i = 0; i < 8; i++) if (!tex.has(String(i))) tex.add(String(i), 0, (i % 4) * w, Math.floor(i / 4) * h, w, h);
  const sprite = scene.add.image(0, 0, HALL_CROWD.key, '0').setDepth(0.1).setOrigin(0, 0).setVisible(false);
  let current: Cue | undefined,
    start = 0;
  const tick = () => {
    if (!current) return;
    const frame = crowdFrame(current, scene.time.now - start);
    if (frame === null) {
      current = undefined;
      sprite.setVisible(false);
      scene.events.off('update', tick);
      return;
    }
    sprite
      .setFrame(String(frame))
      .setPosition(base.x - base.displayWidth / 2, base.y - base.displayHeight / 2 + top * base.scaleY)
      .setScale(2 * base.scaleX, 2 * base.scaleY)
      .setVisible(base.visible);
  };
  reactions.set(bout, (cue) => {
    if (reducedImpactMotion() || (current && priority[current] >= priority[cue])) return;
    if (!current) scene.events.on('update', tick);
    current = cue;
    start = scene.time.now;
    tick();
  });
  scene.events.once('shutdown', () => {
    scene.events.off('update', tick);
    reactions.delete(bout);
  });
}
