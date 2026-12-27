import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as tuning from '../src/scenes/battle/tuning';
import { inlineFigures } from './inlineFigures';

const dir = join(__dirname, '../src/scenes/battle');

describe('bout numbers', () => {
  it('keeps every rival chance between 0 and 1', () => {
    const { RIVAL, INJURY, AMBUSH_CHANCE, CAGE_INJURY_CHANCE, TURN_AROUND, SPOOKY_TALK_CHANCE } = tuning;
    const chances = [
      RIVAL.followOutside,
      RIVAL.followAggressive,
      RIVAL.followCalledOut,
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
      ...Object.values(RIVAL.climbPost).flatMap((byKind) => Object.values(byKind)),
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

  it('writes no match figure straight into a bout file', () => {
    const found = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && f !== 'tuning.ts')
      .flatMap((file) => inlineFigures(readFileSync(join(dir, file), 'utf8')).map((hit) => `${file}: ${hit}`));
    expect(found).toEqual([]);
  });
});

describe('the guard itself', () => {
  it.each([
    'target.sta = Math.max(0, target.sta - Math.round(dmg * 0.18));',
    'on.sta = Math.max(0, on.sta - Math.round(dmg * 0.25));',
    'target.hp = Math.max(1, target.hp - Math.round(target.maxHp * 0.06));',
    'gainMomentum(target, 10);',
    'gainMomentum(attacker, 8);',
    'addCrowdHype(bout, 16);',
    'addCrowdHype(bout, Math.round(4 + power * 7));',
    'const dmg = Math.max(\n  8,\n  Math.round(target.maxHp * share)\n);',
    'if (Math.random() < 0.35) return;',
    'u.sta -= 6;',
    'if (fresh && target.hp < target.maxHp * 0.4) return;',
    'dmg *= 1.25;',
    'const hit = { power: viper ? 2 : base };',
    'let power = 1.6;',
    "const bonus = mgr === 'viper_vance' ? 0.06 : 0;",
    'r.strike = Math.round(r.strike * 1.2);',
    'const odds = Math.max(0.3, ropeBreakChance(match, strength));',
    "await mouthOff(bout, u, 'dodge', 0.4);",
    'return softenHit(Math.round(dmg * mult * (0.94 + Math.random() * jitter)), max);',
  ])('rejects %s', (line) => {
    expect(inlineFigures(line)).not.toEqual([]);
  });

  it.each([
    'u.sta = Math.max(0, u.sta - PIN_STAMINA);',
    'bout.time.delayedCall(Math.max(440, walking + 120), next);',
    'if (target.hp <= 0 || u.activeSlot >= 0) return;',
    'const share = u.sta / Math.max(1, u.maxSta);',
    'target.hp = Math.max(locks ? 1 : 0, target.hp - dmg);',
    "showFloatingText(bout, x, y - 20, dmg === 0 ? 'NO EFFECT' : `-${dmg}`, '#ff6b6b');",
    'showFloatingText(bout, bodyX(u), u.homeY - u.visibleHeight * 0.6, `-${dmg}`, color);',
    'bout.time.delayedCall(1100, () => bout.startTurns()); // 0.5 of dmg * 2',
  ])('allows %s', (line) => {
    expect(inlineFigures(line)).toEqual([]);
  });
});
