import type { BattleUISnapshot } from '../../scenes/battle/types';
import { matchFiles } from '../../data/moveFile/catalogue';

type Details = NonNullable<BattleUISnapshot['practice']>;
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const moveName = (id: string) => matchFiles.get(id)?.name ?? id.replaceAll('_', ' ');

export function practiceObjectiveText(practice: Details): string {
  const { objective: o, count } = practice;
  switch (o.kind) {
    case 'landDistinct':
      return 'Land different strikes ' + count + '/' + o.count;
    case 'land':
      return 'Land ' + moveName(o.move) + ' ' + count + '/' + o.count;
    case 'knockDown':
      return 'Throw / knockdown ' + count + '/' + o.count;
    case 'dealDamage':
      return 'Coach health ≤' + Math.round(o.coachHpRatioAtMost * 100) + '%';
    case 'surviveExchanges':
      return (
        'Survive ' +
        Math.min(count, o.exchanges) +
        '/' +
        o.exchanges +
        ' · health ≥' +
        Math.round(o.heroHpRatioAtLeast * 100) +
        '%'
      );
  }
}
export function practiceProgressLine(practice: Details): string {
  return (
    'Phase ' +
    practice.phase +
    '/' +
    practice.totalPhases +
    ' · ' +
    practiceObjectiveText(practice) +
    ' · ' +
    practice.exchange +
    '/' +
    practice.exchangeCap +
    ' exchanges'
  );
}
export function practiceCoachLine(practice: Details): string {
  return (
    '<span class="conditioning-receipt" role="status" title="' +
    escape(practice.coachSays) +
    '">' +
    escape(practiceProgressLine(practice)) +
    '</span>'
  );
}
export function practiceResultPanel(snap: BattleUISnapshot): string {
  const r = snap.result!;
  const p = snap.practice!;
  const reward = r.practiceReward;
  return `<h2 class="modal-title result-title" style="color:${r.victory ? 'var(--gold)' : 'var(--crimson)'}">${r.victory ? 'PRACTICE COMPLETE!' : 'PRACTICE ENDED'}</h2>
    <div class="battle-result-copy" tabindex="0" aria-label="Practice results">
      <div class="result-line" role="status">${escape(r.victory ? 'All coach objectives complete.' : (r.finishText ?? 'Practice ended.'))}</div>
      <div class="result-line">${escape(practiceProgressLine(p))}</div>
      ${snap.rivals[0] ? '<div class="result-line">Coach health ' + Math.round((snap.rivals[0].hp / Math.max(1, snap.rivals[0].maxHp)) * 100) + '%</div>' : ''}
      ${reward ? '<div class="result-line good">+' + reward.xp + ' XP · +' + reward.stamina + ' stamina next career match</div>' : '<div class="result-line">No training reward. Retry this challenge from the gym.</div>'}
      <div class="result-line">No career match result, cash or injury.</div>
    </div>
    <div class="cmd-grid battle-phase-actions"><button id="btn-return-dojo" class="cmd-btn"><span>${reward ? 'BACK TO GYM' : 'BACK TO GYM / RETRY'}</span></button></div>`;
}
