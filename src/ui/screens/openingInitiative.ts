import { SPEED_JITTER } from '../../scenes/battle/tuning';

interface SpeedRating {
  name: string;
  spd: number;
}

/** The current singles ordering is speed plus a bounded random comparator, not a coin toss. */
export function openingInitiative(player: SpeedRating, rival: SpeedRating): { speeds: string; reason: string } {
  const speeds = `${player.name}: Speed ${player.spd} · ${rival.name}: Speed ${rival.spd}`;
  const difference = player.spd - rival.spd;
  const close = Math.abs(difference) <= SPEED_JITTER / 2;
  const reason = close
    ? 'Close speeds: either wrestler may open the match.'
    : `${difference > 0 ? player.name : rival.name} has the opening speed advantage.`;
  return { speeds, reason };
}
