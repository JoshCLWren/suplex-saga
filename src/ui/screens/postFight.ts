// The man you left lying on the map. Nobody can be robbed: you let him up.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { talkHtml } from '../talk';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** How long the screen ignores clicks after it opens. */
const POST_FIGHT_ARM_MS = 800;

/** All this screen may touch of the UI manager. */
export type PostFightUI = Pick<
  UIManager,
  'activeModal' | 'closeModal' | 'modalOpenedAt' | 'modalPayload'
>;

export function postFightHtml(ui: PostFightUI): string {
  if (!ui.modalPayload.postFight) return '';
  const pf = ui.modalPayload.postFight;
  const tpl = WRESTLER_TEMPLATES[pf.wrestlerId] ?? ALL_WRESTLER_LIST[1];
  return talkHtml({
    who: tpl,
    about: 'Knocked out cold',
    mood: 'hurt',
    says: 'Ugh... okay, okay! You got me. Let me up, man...',
    buttons: `<button id="btn-postfight-spare" class="btn-retro gold">Let him go<small>+8 face</small></button>`,
  });
}

export function bindPostFight(ui: PostFightUI): void {
  // It opens under the player's punch button mid-fight, so for a moment it takes no clicks.
  if (ui.activeModal === 'post_fight') {
    const spare = document.getElementById('btn-postfight-spare') as HTMLButtonElement | null;
    const wait = POST_FIGHT_ARM_MS - (Date.now() - ui.modalOpenedAt);
    if (spare && wait > 0) {
      spare.disabled = true;
      window.setTimeout(() => (spare.disabled = false), wait);
    }
  }

  document.getElementById('btn-postfight-spare')?.addEventListener('click', () => {
    gameState.adjustMorality(8, 'Spared defeated opponent!');
    gameState.recordGoalProgress('spare_rival', 1);
    sound.playSfx('sfx_menu_confirm');
    ui.closeModal();
  });
}
