// Settling a row inside the stable.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { talkHtml } from '../talk';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type InfightingUI = Pick<
  UIManager,
  | 'closeModal'
  | 'getDojoScene'
  | 'modalPayload'
  | 'pendingExpelWarningId'
  | 'renderOverworldHUD'
>;

export function infightingHtml(ui: InfightingUI): string {
  if (!ui.modalPayload.infighting) return '';
  const inf = ui.modalPayload.infighting;
  const nameA = WRESTLER_TEMPLATES[inf.fighterAId]?.name ?? 'Wrestler A';
  const nameB = WRESTLER_TEMPLATES[inf.fighterBId]?.name ?? 'Wrestler B';
  const warnTargetId = ui.pendingExpelWarningId;
  const warnPromises = warnTargetId ? gameState.getProtectTeammatePromisesForTarget(warnTargetId) : [];
  const warnHtml =
    warnTargetId && warnPromises.length > 0
      ? `<div class="jrpg-card" style="border-color:var(--crimson);background:rgba(127,29,29,0.55);color:#ffd4d8;font-size:15px">
           <strong>WARNING!</strong> Expelling <strong>${WRESTLER_TEMPLATES[warnTargetId]?.name ?? 'this wrestler'}</strong> will IMMEDIATELY BREAK
           <strong>${warnPromises.map((p) => p.requesterName).join(', ')}</strong>'s Protect Teammate promise and trigger a betrayal!
           Click the Expel button again to confirm.
         </div>`
      : '';
  const firstA = nameA;
  const firstB = nameB;
  return talkHtml({
    who: WRESTLER_TEMPLATES[inf.fighterAId] ?? ALL_WRESTLER_LIST[1],
    and: WRESTLER_TEMPLATES[inf.fighterBId],
    about: `Fighting with ${nameB}`,
    says: `Boss, tell ${firstB} to stay out of my face, or I'll put him through that wall!`,
    note: warnHtml,
    buttons: `
      <button class="btn-retro gold" data-resolve-infight="reconcile">Talk it out, both of you<small>They get along better, more loyal, +10 face</small></button>
      <button class="btn-retro" data-resolve-infight="break_up">Pull them apart<small>A little better, +7 face</small></button>
      <button class="btn-retro" data-resolve-infight="side_a">${firstA} is right<small>${firstB} won't like it</small></button>
      <button class="btn-retro" data-resolve-infight="side_b">${firstB} is right<small>${firstA} won't like it</small></button>
      <button class="btn-retro primary" data-resolve-infight="let_fight">Let them fight<small>Less loyal, +8 heel</small></button>
      <button class="btn-retro primary" data-resolve-infight="expel_a">${warnTargetId === inf.fighterAId ? 'Really kick out' : 'Kick out'} ${firstA}</button>
      <button class="btn-retro primary" data-resolve-infight="expel_b">${warnTargetId === inf.fighterBId ? 'Really kick out' : 'Kick out'} ${firstB}</button>`,
  });
}

export function bindInfighting(ui: InfightingUI): void {
  // Stable Infighting Resolution
  document.querySelectorAll<HTMLButtonElement>('[data-resolve-infight]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inf = ui.modalPayload.infighting;
      const choice = btn.dataset.resolveInfight as
        | 'break_up'
        | 'reconcile'
        | 'side_a'
        | 'side_b'
        | 'let_fight'
        | 'expel_a'
        | 'expel_b';
      if (inf) {
        if (choice === 'expel_a' || choice === 'expel_b') {
          const targetId = choice === 'expel_a' ? inf.fighterAId : inf.fighterBId;
          const protectedBy = gameState.getProtectTeammatePromisesForTarget(targetId);
          if (protectedBy.length > 0 && ui.pendingExpelWarningId !== targetId) {
            ui.pendingExpelWarningId = targetId;
            sound.playSfx('sfx_timing_miss');
            ui.renderOverworldHUD();
            return;
          }
        }
        gameState.resolveInfighting(inf.fighterAId, inf.fighterBId, choice);
        const dojo = ui.getDojoScene();
        dojo?.clearInfighting();
        if (choice === 'expel_a' || choice === 'expel_b') {
          dojo?.rebuildDojoScouts();
        }
        sound.playSfx(choice === 'break_up' || choice === 'reconcile' ? 'sfx_timing_perfect' : 'sfx_slam');
        ui.closeModal();
      }
    });
  });
}
