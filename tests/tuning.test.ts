import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as tuning from '../src/scenes/battle/tuning';

const dir = join(__dirname, '../src/scenes/battle');

describe('bout numbers', () => {
  it('keeps every rival chance between 0 and 1', () => {
    const { RIVAL, INJURY, AMBUSH_CHANCE, CAGE_INJURY_CHANCE, TURN_AROUND, SPOOKY_TALK_CHANCE } = tuning;
    const chances = [
      RIVAL.followOutside,
      RIVAL.throwOutside,
      RIVAL.throwFood,
      RIVAL.finishDownedMan,
      RIVAL.climbPastDownedMan,
      RIVAL.pickWeakest.base,
      RIVAL.pickWeakest.max,
      RIVAL.pin.base,
      RIVAL.pin.max,
      RIVAL.throwOverTheTop,
      RIVAL.climbCage,
      RIVAL.restWhenTired,
      RIVAL.taunt,
      ...Object.values(RIVAL.climbPost),
      ...Object.values(INJURY.chance),
      INJURY.kowalExtra,
      ...Object.values(AMBUSH_CHANCE),
      ...Object.values(CAGE_INJURY_CHANCE),
      TURN_AROUND.chance,
      SPOOKY_TALK_CHANCE,
    ];
    for (const c of chances) {
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThanOrEqual(1);
    }
  });

  it('lets a spent man afford something after his second wind', () => {
    expect(tuning.SECOND_WIND.atOrUnder + tuning.SECOND_WIND.gain).toBeGreaterThanOrEqual(tuning.THROW_OUT_STAMINA);
  });

  it('writes no chance or stamina figure straight into a bout file', () => {
    const bare = [/Math\.random\(\) *(<|>|<=|>=) *[0-9]/, /\.(sta|hp|momentum) *([-+]=?|<=?|>=?) *[1-9]/];
    const found: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'tuning.ts')) {
      readFileSync(join(dir, file), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (bare.some((b) => b.test(line))) found.push(`${file}:${i + 1} ${line.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });
});
