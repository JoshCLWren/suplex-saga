// The opening uses the same command buttons as turns, with social/neutral
// choices first and ordinary attacks explicitly illegal on further pages.
import { openingStrikePage } from '../../scenes/battle/openingStrikeOptions';
import type { MenuEntry } from '../../scenes/battle/types';
import { HANDSHAKE_FACE } from '../../systems/state/postMatch';

const ringBell =
  '<button id="btn-ring-bell" class="cmd-btn"><span>Ring the Bell</span><span class="cmd-sub">Start match</span></button>';

export function openingActions(
  attacks: readonly MenuEntry[],
  page: number,
  beforeBell: boolean,
  text: (s: string) => string
) {
  const listing = openingStrikePage(beforeBell ? attacks : [], page);
  const { index, pages, entries } = listing;
  const social =
    beforeBell && index === 0
      ? `<button id="btn-pre-match-respect" class="cmd-btn"><span>Shake Hands</span><span class="cmd-sub">+${HANDSHAKE_FACE} Face after bout</span></button><button id="btn-pre-match-decline" class="cmd-btn"><span>Wave Off</span><span class="cmd-sub">No conduct change</span></button>`
      : '';
  const illegal = entries
    .map(
      (attack) =>
        `<button class="cmd-btn dirty" data-opening-attack="${encodeURIComponent(attack.key)}"><span>${text(attack.label)}</span><span class="cmd-sub">${text(attack.sub)}</span></button>`
    )
    .join('');
  const more =
    pages > 1
      ? `<button class="cmd-btn more" data-more><span>${index === 0 ? 'Attack Before Bell' : index === pages - 1 ? 'Opening choices' : 'More attacks'}</span><span class="cmd-sub">${index === 0 ? 'Illegal · DQ risk' : 'Page ' + (index + 1) + ' of ' + pages}</span></button>`
      : '';
  return { html: social + illegal + ringBell + more, index };
}
