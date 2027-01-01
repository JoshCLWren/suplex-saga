// Handoff of a drawn endpoint to its authoritative individual combat sprite.
import type { CombatUnit } from '../BattleScene';
import { nativeSettledFloor } from './groundedTravel';
import type { Running } from './nativeRun';

export function placeFinishedActor(m: Running, u: CombatUnit, x: number, role: 'a' | 'b') {
  const y = nativeSettledFloor(m, role, u);
  u.sprite!.setVisible(true).setPosition(m.origin + m.dir * x * m.metre, y);
  if (m.groundedTravel || m.exitDepth) u.groundY = y;
  if (m.exitDepth) {
    u.sprite!.setDepth(25 + Math.round(y));
    u.shadow?.setDepth(20 + Math.round(y));
  }
}
