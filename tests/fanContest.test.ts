import { describe, expect, it } from 'vitest';
import {
  CONTESTS,
  LOSS_POPULARITY,
  SIDE_BET,
  WIN_POPULARITY,
  contestOdds,
  fanContestOpen,
  manners,
  playContest,
} from '../src/systems/fanContest';
import type { SaveData, WrestlerState } from '../src/types';

const man = (over: Partial<WrestlerState> = {}) =>
  ({ level: 1, grapple: 25, def: 14, maxHp: 150, ...over }) as WrestlerState;

const save = (over: Partial<SaveData> = {}) =>
  ({ rosterIds: ['a'], wrestlers: { a: man() }, popularity: 30, totalWorldMatches: 4, ...over }) as unknown as SaveData;

describe('a contest with a loud fan', () => {
  it('offers the four the owner picked', () => {
    expect(CONTESTS.map((c) => c.id)).toEqual(['arm_wrestle', 'punch', 'strength', 'talk']);
  });

  it('favours a strong man at arm wrestling and a known man at talking', () => {
    expect(contestOdds('arm_wrestle', man({ grapple: 32 }), 0)).toBeGreaterThan(contestOdds('arm_wrestle', man(), 0));
    expect(contestOdds('talk', man(), 80)).toBeGreaterThan(contestOdds('talk', man(), 0));
    expect(contestOdds('punch', man({ def: 999 }), 0)).toBeLessThan(1);
  });

  it('moves popularity up on a win and down on a loss', () => {
    const won = save();
    expect(playContest(won, 'arm_wrestle', 0)).toMatchObject({ won: true });
    expect(won.popularity).toBe(30 + WIN_POPULARITY);
    const lost = save();
    expect(playContest(lost, 'arm_wrestle', 0.999)).toMatchObject({ won: false });
    expect(lost.popularity).toBe(30 - LOSS_POPULARITY);
  });

  it('counts once until you have had another match', () => {
    const data = save();
    playContest(data, 'punch', 0);
    expect(fanContestOpen(data)).toBe(false);
    expect(playContest(data, 'punch', 0)).toBeNull();
    expect(data.popularity).toBe(30 + WIN_POPULARITY);
    data.totalWorldMatches += 1;
    expect(fanContestOpen(data)).toBe(true);
  });

  it('lets you be nice or mean, and only the mean winner takes his money', () => {
    const [nice, mean] = manners(true, 'Gary');
    expect(nice).toMatchObject({ nice: true, cash: 0 });
    expect(nice.morality).toBeGreaterThan(0);
    expect(mean.cash).toBe(SIDE_BET);
    expect(mean.morality).toBeLessThan(0);
    expect(manners(false, 'Gary').every((m) => m.cash === 0)).toBe(true);
  });
});
