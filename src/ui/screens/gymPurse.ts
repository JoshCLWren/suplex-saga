import { MANAGERS } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { cleanWinBonus, defeatStake, DIRECT_SINGLES_PURSE, victoryPurse } from '../../systems/matchPurse';

export function renderGymPurse(host: HTMLElement, hasNext: boolean): void {
  host.replaceChildren();
  const { data } = gameState;
  const heading = document.createElement('p');
  heading.textContent = 'Match earnings & spending';
  const summary = document.createElement('p');
  const details = document.createElement('p');
  if (hasNext) {
    const purse = victoryPurse(data, DIRECT_SINGLES_PURSE, gameState.getRuleBreakerPayoutMultiplier());
    summary.textContent = `Win: +$${purse.cashEarned} · Loss: −$${defeatStake(data.cash)}`;
    const modifiers = [
      `Base $${DIRECT_SINGLES_PURSE}`,
      ...(purse.salaryPct !== 100 ? [`salary ${purse.salaryPct}%`] : []),
      ...(purse.championBonusCash ? [`champion bonus +$${purse.championBonusCash}`] : []),
      ...(purse.ruleBreakerPenaltyPct ? [`known cheat −${purse.ruleBreakerPenaltyPct}%`] : []),
      ...(purse.managerCashPct
        ? [
            `${MANAGERS.find((m) => m.id === data.activeManagerId)?.name}: ${purse.managerCashPct > 0 ? '+' : ''}${purse.managerCashPct}%`,
          ]
        : []),
    ];
    details.textContent = `${modifiers.join(' · ')}. Estimate at current rates; cheating can reduce pay. Training is free and awards XP, not cash.`;
  } else {
    summary.textContent = 'No bout available yet.';
    details.textContent = 'Training is free and awards XP, not cash.';
  }
  const conduct = document.createElement('p');
  const level = data.ruleBreakerLevel;
  const bonus = cleanWinBonus(level, false);
  conduct.textContent = bonus
    ? `Clean win: +${bonus} extra popularity. Successful cheats build Rule Breaker skill: less chance of detection, but smaller purses and loss of that clean-record bonus.`
    : `Rule Breaker Lv ${level}: no clean-record popularity bonus. Cheats are easier to hide, but your future purses are smaller.`;
  host.append(heading, summary, details, conduct);
}
