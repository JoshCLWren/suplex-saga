// Guided practice is not sparring: the coach receives the student's moves,
// waits for the ordinary recovery/turn scheduler, and never launches an attack.
import type { RivalAIBout } from './rivalAI';
import type { CombatUnit } from './types';
import { practiceDetails } from './practiceBout';

export function takeCoachTurn(bout: RivalAIBout, coach: CombatUnit): void {
  const match = bout.match;
  const token = bout.matchToken;
  const guidance = practiceDetails(bout);
  coach.guarding = true;
  bout.logText = guidance?.feedback ?? guidance?.coachSays ?? 'Coach waits for the next technique.';
  bout.emitSnapshot();
  bout.time.delayedCall(360, () => {
    if (bout.phase === 'animating' && bout.match === match && bout.matchToken === token && match.practice && !coach.ko)
      bout.advanceTurn();
  });
}
