import type { Result } from '../../data/moveFile/move';
import { POSE } from '../../systems/paperDoll';

interface EndingSprite {
  setAngle(angle: number): unknown;
  setFrame(frame: number): unknown;
}

const endings: Record<Result['attackerEnds'], number> = {
  standing: POSE.IDLE,
  turned_away: POSE.IDLE,
  down: POSE.FLAT,
  on_top_rope: POSE.OVERHEAD,
};

/** The last authored frame hands off to the matching standing/lying pose for both wrestlers. */
export function restoreFileEnds(
  result: Pick<Result, 'attackerEnds' | 'defenderEnds'>,
  attacker: EndingSprite,
  defender: EndingSprite
): void {
  attacker.setAngle(0);
  defender.setAngle(0);
  attacker.setFrame(endings[result.attackerEnds]);
  defender.setFrame(endings[result.defenderEnds]);
}
