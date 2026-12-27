import { describe, expect, it } from 'vitest';
import { EARLY, counters, quickFightTeams } from '../src/systems/earlyBooking';
import type { WrestlingStyle } from '../src/types';

const lead = (style: WrestlingStyle) => [style];

describe('early quick fights', () => {
  it('calls a team a counter when its lead resists everything you have or hits you for double', () => {
    expect(counters(['Technician'], ['Dirty Heel'])).toBe(true); // shrugs it off
    expect(counters(['Strong Style'], ['Technician'])).toBe(true); // resists it
    expect(counters(['Technician'], ['Submission'])).toBe(false);
    expect(counters(['Jobber'], ['Supernatural'])).toBe(true);
    expect(counters(['Brawler'], ['Hardcore'])).toBe(false);
    // One style that gets through is enough, so long as he does not hit you for double
    expect(counters(['Strong Style', 'Brawler'], ['Showman'])).toBe(false);
    expect(counters(['Technician', 'Brawler'], ['Dirty Heel'])).toBe(true);
  });

  it('passes counter teams over until the third win, then offers every team', () => {
    const teams: WrestlingStyle[] = ['Dirty Heel', 'Hardcore'];
    expect(quickFightTeams(teams, 0, ['Technician'], lead)).toEqual(['Hardcore']);
    expect(quickFightTeams(teams, EARLY.wins - 1, ['Technician'], lead)).toEqual(['Hardcore']);
    expect(quickFightTeams(teams, EARLY.wins, ['Technician'], lead)).toEqual(teams);
  });

  it('keeps every team when all of them counter you, so there is still a fight', () => {
    const teams: WrestlingStyle[] = ['Dirty Heel', 'Powerhouse'];
    expect(quickFightTeams(teams, 0, ['Technician'], lead)).toEqual(teams);
  });
});
