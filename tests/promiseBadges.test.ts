import { describe, expect, it } from 'vitest';
import type { WrestlerPromise } from '../src/types';
import { promiseBadgesHtml, TARGET_IN_JAIL } from '../src/ui/screens/promiseBadges';

const promise = (over: Partial<WrestlerPromise>): WrestlerPromise => ({
  id: 'p1',
  type: 'revenge',
  requesterId: 'a',
  targetWrestlerId: 'b',
  reason: 'grudge',
  criteriaText: 'Defeat B directly in a match.',
  matchesLeft: 2,
  failureConsequence: '',
  ...over,
});

describe('promise badges on the stable card', () => {
  it('says when the man you swore to beat is in jail', () => {
    expect(promiseBadgesHtml([promise({})], (id) => id === 'b')).toContain(TARGET_IN_JAIL);
  });

  it('says nothing about jail when he is free', () => {
    expect(promiseBadgesHtml([promise({})], () => false)).not.toContain(TARGET_IN_JAIL);
  });

  it('leaves the line off promises that are not about beating him', () => {
    const html = promiseBadgesHtml([promise({ type: 'jail_escape' })], () => true);
    expect(html).not.toContain(TARGET_IN_JAIL);
  });

  it('shows every promise, not only the first', () => {
    const second = promise({ id: 'p2', type: 'recover_title', criteriaText: 'Win a title match.' });
    const html = promiseBadgesHtml([promise({}), second], () => false);
    expect(html).toContain('REVENGE PROMISE (2 LEFT)');
    expect(html).toContain('RECOVER_TITLE PROMISE (2 LEFT): Win a title match.');
  });
});
