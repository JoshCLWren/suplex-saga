import { isGymBookableModel } from '../data/firstGym';
import { WRESTLER_TEMPLATES } from '../data/roster';
import { getStyleEffectiveness } from '../data/styles';
import type { SaveData } from '../types';

export type GymChallenger = {
  id: string;
  stable: string;
  model: string;
  matchup: 'Favorable' | 'Neutral' | 'Unfavorable';
  advantage: number;
  attack: number;
  defense: number;
  beaten: boolean;
};

export function gymLadder(data: Pick<SaveData, 'rosterIds' | 'rivalStables'>) {
  const hero = WRESTLER_TEMPLATES[data.rosterIds[0]];
  const challengers: GymChallenger[] = [];
  if (hero)
    for (const stable of data.rivalStables) {
      if (stable.memberIds.length !== 1) continue;
      const id = stable.memberIds[0];
      const foe = WRESTLER_TEMPLATES[id];
      if (!foe || id === hero.id || !isGymBookableModel(foe.appearance.model)) continue;
      const attack = getStyleEffectiveness(hero.styles, foe.styles).multiplier;
      const defense = getStyleEffectiveness(foe.styles, hero.styles).multiplier;
      const advantage = attack - defense;
      challengers.push({
        id,
        stable: stable.id,
        model: foe.appearance.model,
        matchup: advantage > 0 ? 'Favorable' : advantage < 0 ? 'Unfavorable' : 'Neutral',
        advantage,
        attack,
        defense,
        // Gym rivals never fight off-screen. Their saved loss record is a win by this player.
        beaten: stable.losses > 0,
      });
    }
  challengers.sort((a, b) => b.advantage - a.advantage || a.model.localeCompare(b.model));
  const champion = challengers.at(-1);
  const next = challengers.find((foe) => !foe.beaten);
  return { challengers, champion, next: next ?? champion, complete: Boolean(champion && !next) };
}
