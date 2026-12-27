// A painted grim reaper stands up behind a Supernatural man on his big moves.
import type { BattleScene } from '../BattleScene';
import { BIG_HIT_POWER } from './tuning';
import type { CombatUnit } from './types';

/** Cells of the reaper sheet, in the order they were painted. */
export const REAPER = { RISE: 0, HALF: 1, UP: 2, SWING: 3, FOLLOW: 4, LAUGH: 5, FADE: 6, PUFF: 7 } as const;
/** How tall he stands beside the man he is behind. */
const HEIGHT = 1.3;
/** Pixels he covers in his 384px cell with the scythe up, and how far down the cell his smoke ends. */
const PAINTED = 362;
const FLOOR = 739 / 768;
/** How far behind the man, in the man's own heights. */
const BEHIND = 0.45;
const FRAME_MS = 130;

export type ReaperBout = Pick<BattleScene, 'add' | 'scale' | 'time'>;

/** His signature, or any move big enough to draw a shout. */
export function summonsReaper(attacker: CombatUnit, name: string, power: number): boolean {
  return attacker.styles.includes('Supernatural') && (name === attacker.signatureName || power >= BIG_HIT_POWER);
}

/** He rises with his scythe up and waits. Call what comes back when the move hits: he swings, laughs and is gone. */
export function raiseReaper(bout: ReaperBout, attacker: CombatUnit, target: CombatUnit): () => void {
  const s = attacker.sprite;
  if (!s) return () => undefined;
  const toward = (target.sprite?.x ?? target.homeX) >= s.x ? 1 : -1;
  const margin = attacker.visibleHeight * 0.4;
  const x = Math.min(bout.scale.width - margin, Math.max(margin, s.x - toward * attacker.visibleHeight * BEHIND));
  const reaper = bout.add
    .sprite(x, s.y, 'reaper', REAPER.RISE)
    .setOrigin(0.5, FLOOR)
    .setScale((HEIGHT * attacker.visibleHeight) / PAINTED)
    .setFlipX(toward < 0)
    .setDepth(s.depth - 0.6);
  let struck = false;
  [REAPER.HALF, REAPER.UP].forEach((frame, i) => {
    bout.time.delayedCall(FRAME_MS * (i + 1), () => {
      if (!struck) reaper.setFrame(frame);
    });
  });
  return () => {
    if (struck) return;
    struck = true;
    reaper.setFrame(REAPER.SWING);
    const after = [REAPER.FOLLOW, REAPER.LAUGH, REAPER.LAUGH, REAPER.FADE, REAPER.PUFF];
    after.forEach((frame, i) => {
      bout.time.delayedCall(FRAME_MS * (i + 1), () => reaper.setFrame(frame));
    });
    bout.time.delayedCall(FRAME_MS * (after.length + 1), () => reaper.destroy());
  };
}
