// The loud fan on the street: pick the contest, see who won, pick how to take it.
import { civilianName } from '../../data/roster';
import {
  CONTESTS,
  LOSS_POPULARITY,
  WIN_POPULARITY,
  fanContestOpen,
  manners,
  playContest,
  type ContestResult,
} from '../../systems/fanContest';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { dressedAsFan } from '../../systems/paperDoll';
import type { RovingAltercation, WrestlerTemplate } from '../../types';
import { talkHtml } from '../talk';
import type { EncounterUI } from './encounter';

/** What happened in front of this fan, kept while he is still talking to you. */
const results = new WeakMap<RovingAltercation, ContestResult>();

export function fanContestHtml(alt: RovingAltercation, tpl: WrestlerTemplate): string {
  const result = results.get(alt);
  const contest = result && CONTESTS.find((c) => c.id === result.id)!;
  const open = fanContestOpen(gameState.data);
  let says = "Pro wrestling is FAKE! Prove you're tough, right here, right now!";
  let note = `Win: +${WIN_POPULARITY} popularity. Lose: -${LOSS_POPULARITY}.`;
  let buttons = CONTESTS.map(
    (c) => `<button id="btn-fan-${c.id}" class="btn-retro primary">${c.label}<small>${c.uses}</small></button>`
  ).join('');
  if (result && contest) {
    says = result.won ? contest.won : contest.lost;
    note = result.won ? `You win. +${WIN_POPULARITY} popularity.` : `He wins. -${LOSS_POPULARITY} popularity.`;
    buttons = manners(result.won, civilianName(tpl.id))
      .map((m) => `<button id="btn-fan-${m.nice ? 'nice' : 'mean'}" class="btn-retro">${m.label}</button>`)
      .join('');
  } else if (!open) {
    says = "Everybody here just watched you. Come back when you've had a real match, faker.";
    note = '';
    buttons = '';
  }
  return talkHtml({
    who: { ...tpl, appearance: dressedAsFan(tpl.appearance) },
    name: civilianName(tpl.id),
    about: 'Loudmouth fan',
    says,
    note,
    mood: result?.won && result.id !== 'talk' ? 'hurt' : undefined,
    buttons: result ? buttons : `${buttons}<button id="btn-enc-walk" class="btn-retro">Walk away</button>`,
  });
}

export function bindFanContest(ui: EncounterUI): void {
  const alt = ui.modalPayload.altercation;
  if (!alt || alt.kind !== 'fan_challenge') return;
  for (const c of CONTESTS) {
    document.getElementById(`btn-fan-${c.id}`)?.addEventListener('click', () => {
      const result = playContest(gameState.data, c.id);
      if (!result) return;
      results.set(alt, result);
      sound.playSfx(result.won ? 'sfx_victory' : 'sfx_timing_miss');
      gameState.checkPopularityTitleShots();
      void gameState.saveNow();
      ui.renderOverworldHUD();
    });
  }
  const result = results.get(alt);
  if (!result) return;
  for (const m of manners(result.won, civilianName(alt.wrestlerId))) {
    document.getElementById(`btn-fan-${m.nice ? 'nice' : 'mean'}`)?.addEventListener('click', () => {
      results.delete(alt);
      gameState.data.cash += m.cash;
      gameState.adjustMorality(m.morality, m.news);
      ui.closeModal();
    });
  }
}
