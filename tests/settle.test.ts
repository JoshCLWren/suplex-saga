import { describe, expect, it } from 'vitest';
import { settleFor, staysDown } from '../src/scenes/stage/settle';

const up = 1;
const flat = 0.2;

describe('how two men get from the end of a 3D clip to where the rules leave them', () => {
  it('shows him fall when the rules drop a man the clip left standing', () => {
    expect(settleFor('strike', 'down', 'land', { a: up, b: up })).toEqual({ target: 'fall' });
  });

  it('shows the attacker crash after a missed running move', () => {
    expect(settleFor('running', 'down', 'dodge', { a: up, b: up })).toEqual({ attacker: 'fall' });
  });

  it('gets an attacker up off the mat instead of popping him upright', () => {
    expect(settleFor('grapple', 'down', 'land', { a: flat, b: flat })).toEqual({ attacker: 'rise' });
  });

  it('keeps a thrown man on the mat until the rules take over', () => {
    expect(staysDown('down', 'land', { b: flat })).toBe(true);
    expect(staysDown('up', 'land', { b: flat })).toBe(false);
  });

  it('does nothing when the clip already agrees with the rules', () => {
    expect(settleFor('strike', 'up', 'land', { a: up, b: up })).toEqual({});
    expect(settleFor('strike', 'down', 'dodge', { a: up, b: up })).toEqual({});
  });
});
