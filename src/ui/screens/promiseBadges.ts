// The promises a stablemate is holding you to, as shown on his card.
import type { WrestlerPromise } from '../../types';

export const TARGET_IN_JAIL = 'He is in County Jail. Bail him or break him out.';

export function promiseBadgesHtml(
  promises: WrestlerPromise[] | undefined,
  isJailed: (id: string) => boolean
): string {
  return (promises ?? [])
    .map((p) => {
      const jailed = p.type === 'revenge' && !!p.targetWrestlerId && isJailed(p.targetWrestlerId);
      return `<div class="badge-danger" style="line-height:1.35">${p.type.toUpperCase()} PROMISE (${p.matchesLeft} LEFT): ${p.criteriaText}${jailed ? `<br>${TARGET_IN_JAIL}` : ''}</div>`;
    })
    .join('');
}
