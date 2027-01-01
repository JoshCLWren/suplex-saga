import { FIRST_GYM_STARTERS } from '../../data/firstGym';
import { gymCareerProfile } from '../../data/gymProfiles';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { matchFiles } from '../../data/moveFile/catalogue';
import type { MatchDef, SaveData, WrestlerTemplate } from '../../types';
import { canRunGymDrill, gymMatchCount } from '../gymDrills';
import { PRACTICE_CHALLENGES, practiceChallengeAt } from './catalogue';
import { practiceMatchId } from './reward';
import { practiceProblems } from './feasibility';
import type { PracticeChallenge } from './challenge';

export function practiceDefinition(id: string): PracticeChallenge | undefined {
  return PRACTICE_CHALLENGES.find((c) => c.id === id);
}

/** Actual current hero template; practice deliberately ignores saved level, damage and injuries. */
export function practiceHero(data: SaveData): WrestlerTemplate | undefined {
  const model = data.hero?.appearance.model;
  const id = data.rosterIds[0];
  if (!model || !id || !canRunGymDrill(data, id)) return;
  return gymCareerProfile(model);
}

export function buildPracticeMatch(data: SaveData): MatchDef | undefined {
  const hero = practiceHero(data);
  if (!hero) return;
  const interval = gymMatchCount(data);
  const challenge = practiceChallengeAt(interval, (c) => practiceProblems(c, matchFiles).length === 0);
  if (!challenge) return;
  const coachModel = FIRST_GYM_STARTERS.find(([model]) => model !== hero.appearance.model)?.[0];
  const coach = Object.values(WRESTLER_TEMPLATES).find((t) => t.appearance.model === coachModel && t.id !== hero.id);
  if (!coach) return;
  return {
    id: practiceMatchId(challenge.id, interval),
    practice: { challengeId: challenge.id, interval },
    venueId: 'indie',
    venueName: 'The Gym',
    bgKey: 'arena_indie',
    bgmKey: 'bgm_battle',
    name: 'Coach Practice: ' + challenge.title,
    format: '1v1',
    formatLabel: 'Practice',
    activeSlots: 1,
    minPartySize: 1,
    recommendedLevel: 1,
    rewardCash: 0,
    rewardXp: 0,
    description: challenge.phases[0].coachSays,
    rivals: [
      {
        id: coach.id,
        name: coach.name,
        title: 'Practice coach',
        styles: [...hero.styles],
        spriteKey: coach.spriteKey,
        nativeFacing: coach.nativeFacing,
        heightScale: coach.heightScale,
        appearance: structuredClone(coach.appearance),
        ...hero.baseStats,
        signatureName: '',
      },
    ],
  };
}
