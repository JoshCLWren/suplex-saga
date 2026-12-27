// Rob or spare the man you left lying on the map.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { talkHtml } from '../talk';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** How long the rob-or-spare choice ignores clicks after it opens. */
const POST_FIGHT_ARM_MS = 800;

/** All this screen may touch of the UI manager. */
export type PostFightUI = Pick<
  UIManager,
  'activeModal' | 'closeModal' | 'getDojoScene' | 'modalOpenedAt' | 'modalPayload' | 'openModal'
>;

export function postFightHtml(ui: PostFightUI): string {
  if (!ui.modalPayload.postFight) return '';
  const pf = ui.modalPayload.postFight;
  const tpl = WRESTLER_TEMPLATES[pf.wrestlerId] ?? ALL_WRESTLER_LIST[1];
  return talkHtml({
    who: tpl,
    about: 'Knocked out cold',
    mood: 'hurt',
    says: 'Ugh... okay, okay! You got me. Just leave my wallet alone, man...',
    buttons: `
      <button id="btn-postfight-spare" class="btn-retro gold">Let him go<small>+8 face</small></button>
      <button id="btn-postfight-rob" class="btn-retro primary">Rob him, about $${pf.robCash}<small>+15 heel, -8 popularity, ${Math.round(pf.arrestRisk * 100)}% chance of jail</small></button>`,
  });
}

export function bindPostFight(ui: PostFightUI): void {
  // Post-Overworld-Fight Rob / Spare. It opens under the player's punch button mid-fight, so for a moment it
  // takes no clicks: a punch meant for the fight once robbed the man and landed the owner in jail.
  if (ui.activeModal === 'post_fight') {
    const choices = ['btn-postfight-rob', 'btn-postfight-spare'].map(
      (id) => document.getElementById(id) as HTMLButtonElement | null
    );
    const wait = POST_FIGHT_ARM_MS - (Date.now() - ui.modalOpenedAt);
    if (wait > 0) {
      for (const b of choices) if (b) b.disabled = true;
      window.setTimeout(() => choices.forEach((b) => b && (b.disabled = false)), wait);
    }
  }

  document.getElementById('btn-postfight-rob')?.addEventListener('click', () => {
    const pf = ui.modalPayload.postFight;
    const room = pf?.roomId ?? ui.getDojoScene()?.getCurrentRoom() ?? 'streets';
    const res = gameState.attemptRobNpc(room);
    if (res.arrested) {
      sound.playSfx('sfx_timing_miss');
      sound.playSfx('sfx_bell');
      ui.getDojoScene()?.switchRoom('jail');
      ui.openModal('arrested');
    } else {
      sound.playSfx('sfx_train');
      ui.getDojoScene()?.celebrateEffect();
      ui.closeModal();
    }
  });

  document.getElementById('btn-postfight-spare')?.addEventListener('click', () => {
    gameState.adjustMorality(8, 'Spared defeated opponent!');
    gameState.recordGoalProgress('spare_rival', 1);
    sound.playSfx('sfx_menu_confirm');
    ui.closeModal();
  });
}
