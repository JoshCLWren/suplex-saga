// The short scuffle on the map: a few blows, then somebody pulls you apart and the match is booked.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { bookGrudge, SCUFFLE_BLOWS } from '../../systems/feud';
import { gameState } from '../../systems/gameState';
import { POSE } from '../../systems/paperDoll';
import type { MapFightDojo } from './mapFight';
import { updateEntityHpBar } from './hpBar';
import { showOverworldFloat } from './floatText';
import type { RovingWrestlerEntity } from './types';

/** One blow between you (or your men) and him. True when it broke the scuffle up. */
export function countScuffleBlow(dojo: MapFightDojo, rival: RovingWrestlerEntity): boolean {
  rival.blows = (rival.blows ?? 0) + 1;
  if (rival.blows < SCUFFLE_BLOWS) return false;
  breakUp(dojo, rival);
  return true;
}

function breakUp(dojo: MapFightDojo, rival: RovingWrestlerEntity): void {
  // The fight is over for everybody
  for (const r of dojo.rovingWrestlers) {
    r.hostileTo = null;
    r.owes = 0;
    r.blows = 0;
    updateEntityHpBar(dojo, r);
  }
  rival.sprite.setFrame(POSE.TAUNT);
  sound.playSfx('sfx_bell');
  showOverworldFloat(dojo, rival.sprite.x, rival.sprite.y - 110 * dojo.people, 'BREAK IT UP!', '#ffd447');
  // A heckler only borrows a wrestler's face: there is nobody to book
  if (rival.isFan) return;
  const name = WRESTLER_TEMPLATES[rival.wrestlerId]?.name ?? 'him';
  const booked = bookGrudge(gameState.data, rival.wrestlerId, rival.stableId);
  dojo.game.events.emit(
    'dojo-news',
    booked
      ? `Your scuffle with ${name} was broken up. Grudge match booked: see THE RING.`
      : `Broken up again. Your grudge match with ${name} is already booked.`
  );
  dojo.game.events.emit('dojo-hud-refresh');
  void gameState.saveNow();
}
