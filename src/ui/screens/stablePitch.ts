// The man who ran in finds you on the map and makes his stable's pitch (#173).
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { PITCH, shakeOnIt, turnDown } from '../../systems/stablePitch';
import type { RovingAltercation, WrestlerTemplate } from '../../types';
import { talkHtml } from '../talk';
import type { EncounterUI } from './encounter';

export function stablePitchHtml(alt: RovingAltercation, tpl: WrestlerTemplate): string {
  const name = gameState.data.rivalStables.find((s) => s.id === alt.stableId)?.name ?? 'my stable';
  return talkHtml({
    who: tpl,
    about: name,
    says: `You've seen what we can do. Shake on it, and ${name} stays out of your matches.`,
    note: `Shake: ${name} won't ambush you for your next ${PITCH.matches} matches. Say no and ${tpl.name} may hold it against you.`,
    buttons: `<button id="btn-pitch-shake" class="btn-retro primary">Shake on it</button><button id="btn-pitch-refuse" class="btn-retro">No deal</button>`,
  });
}

export function bindStablePitch(ui: EncounterUI): void {
  const answer = (sfx: 'sfx_menu_confirm' | 'sfx_menu_move', apply: () => void) => () => {
    sound.playSfx(sfx);
    apply();
    void gameState.saveNow();
    ui.closeModal();
    ui.renderOverworldHUD();
  };
  document.getElementById('btn-pitch-shake')?.addEventListener(
    'click',
    answer('sfx_menu_confirm', () => shakeOnIt(gameState.data))
  );
  document.getElementById('btn-pitch-refuse')?.addEventListener(
    'click',
    answer('sfx_menu_move', () => void turnDown(gameState.data))
  );
}
