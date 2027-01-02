import type { BattleUISnapshot, MenuEntry } from '../../scenes/battle/types';
import { matchFiles } from '../../data/moveFile/catalogue';
import { sourceQualityModel } from '../../data/sourceQualityModels';

type Details = NonNullable<BattleUISnapshot['practice']>;
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const moveName = (id: string) => matchFiles.get(id)?.name ?? id.replaceAll('_', ' ');
const coach = (p: Details) => 'Coach ' + p.coachName.split(' ')[0];

/** Dialogue is readable in the same lower command panel, never a checklist
 * phase badge or a floating card over the actual native move playback. */
export function practiceCoachLine(
  practice: Details,
  choice?: { label: string; suggested: boolean },
  coachModel?: string
): string {
  const line = practice.feedback ?? practice.coachSays;
  const suggestion =
    choice?.label ??
    (!choice && !practice.feedback && practice.suggestions[0] ? moveName(practice.suggestions[0]) : '');
  const next =
    practice.outcome !== 'active' || !suggestion || line.toLowerCase().includes(suggestion.toLowerCase())
      ? ''
      : choice && !choice.suggested
        ? ' Try ' + suggestion + ' to set up the next technique.'
        : ' Try ' + suggestion + ' next.';
  const portrait = coachModel ? sourceQualityModel(coachModel)?.portrait : undefined;
  return (
    '<div class="practice-coach-dialogue" role="status" aria-live="polite">' +
    '<div class="practice-coach-words"><strong>' +
    escape(coach(practice)) +
    ':</strong><span>' +
    escape(line + next) +
    '</span></div>' +
    (portrait ? '<span class="practice-coach-portrait"><img src="' + escape(portrait) + '" alt="" /></span>' : '') +
    '</div>'
  );
}

/** Choose the next instruction from the same legal menu, not a parallel
 * guessed list. If a setup is unavailable, explicitly guide a legal setup. */
export function practiceMenuDialogue(practice: Details, entries: readonly MenuEntry[], coachModel?: string): string {
  const recommended = entries.find((m) => !m.locked && m.key.startsWith('move:') && m.tone === 'hot');
  const fallback = entries.find(
    (m) => !m.locked && (m.key.startsWith('move:') || m.key.startsWith('circle:') || m.key === 'rest')
  );
  const choice = recommended ?? fallback;
  return practiceCoachLine(
    practice,
    choice ? { label: choice.label, suggested: Boolean(recommended) } : undefined,
    coachModel
  );
}

export function practiceResultPanel(snap: BattleUISnapshot): string {
  const r = snap.result!;
  const p = snap.practice!;
  const reward = r.practiceReward;
  return `<h2 class="modal-title result-title" style="color:${r.victory ? 'var(--gold)' : 'var(--crimson)'}">${r.victory ? 'PRACTICE COMPLETE!' : 'PRACTICE ENDED'}</h2>
    <div class="battle-result-copy" tabindex="0" aria-label="Practice results">
      <div class="result-line" role="status"><b>${escape(coach(p))}:</b> ${escape(r.victory ? 'Good work. You completed the techniques.' : (r.finishText ?? 'Practice ended.'))}</div>
      ${reward ? '<div class="result-line good">+' + reward.xp + ' XP · +' + reward.stamina + ' stamina next career match</div>' : '<div class="result-line">No training reward. Retry this challenge from the gym.</div>'}
      <div class="result-line">No career match result, cash or injury.</div>
    </div>
    <div class="cmd-grid battle-phase-actions"><button id="btn-return-dojo" class="cmd-btn"><span>${reward ? 'BACK TO GYM' : 'BACK TO GYM / RETRY'}</span></button></div>`;
}
