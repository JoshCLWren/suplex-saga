// Tapping your own man on the map (#180): break up his fight, or hear what is on his mind.
import { gameState } from '../../systems/gameState';
import { stablemateLine } from '../../systems/stablemateLine';
import { say, type EncountersDojo } from './encounters';
import type { RovingWrestlerEntity } from './types';

export function tapAlly(dojo: EncountersDojo, r: RovingWrestlerEntity): void {
  const fight = dojo.activeInfighting;
  if (fight && (fight.fighterAId === r.wrestlerId || fight.fighterBId === r.wrestlerId)) {
    dojo.game.events.emit('dojo-infighting', fight);
    return;
  }
  say(dojo, r.sprite, stablemateLine(gameState.data, r.wrestlerId), 2200);
}
