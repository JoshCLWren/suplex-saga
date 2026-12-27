// What a man is like and how he grows: face or heel, what he chooses, and experience.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { SaveData, WrestlerState } from '../../types';

export function xpForLevel(level: number): number {
  return 65 + (level - 1) * 55;
}

export function getWrestlerMoralityProfile(w: WrestlerState): {
  face: number;
  heel: number;
  label: string;
  color: string;
} {
  const face = w.faceMeter ?? 0;
  const heel = w.heelMeter ?? 0;
  if (face >= 35 && heel >= 35) {
    return {
      face,
      heel,
      label: face >= heel ? 'BELOVED RULE-BREAKER' : 'HONORABLE VILLAIN',
      color: '#da77f2',
    };
  }
  if (face >= 20 && heel >= 20) {
    return { face, heel, label: 'UNPREDICTABLE WILDCARD', color: '#ffd447' };
  }
  if (face >= 35) return { face, heel, label: 'PURE BABYFACE', color: '#2ed573' };
  if (face >= 12) return { face, heel, label: 'CROWD FAVORITE', color: '#38d9ff' };
  if (heel >= 35) return { face, heel, label: 'RUTHLESS HEEL', color: '#ff4757' };
  if (heel >= 12) return { face, heel, label: 'RULE BREAKER', color: '#ff8a47' };
  return { face, heel, label: 'NEUTRAL', color: '#cbd5e1' };
}

export function adjustWrestlerMorality(data: SaveData, wrestlerId: string, faceDelta: number, heelDelta: number): void {
  const w = data.wrestlers[wrestlerId];
  if (!w) return;
  if (faceDelta !== 0) {
    w.faceMeter = Math.max(0, Math.min(100, Math.round(w.faceMeter + faceDelta)));
  }
  if (heelDelta !== 0) {
    w.heelMeter = Math.max(0, Math.min(100, Math.round(w.heelMeter + heelDelta)));
  }
  // Keep global player mirror synced with lead wrestler
  if (data.rosterIds[0] === wrestlerId) {
    data.faceMeter = w.faceMeter;
    data.heelMeter = w.heelMeter;
    data.morality = w.faceMeter - w.heelMeter;
  }
}

/**
 * Evaluates an NPC wrestler's decision using their independent morality, loyalty, and criminal profile.
 */
export function evaluateNpcDecision(
  w: WrestlerState,
  action: 'join_unprovoked_attack' | 'attack_injured' | 'steal_title_shot' | 'betray_teammate'
): { willing: boolean; reason: string } {
  if (action === 'join_unprovoked_attack') {
    if (w.faceMeter >= 30 && w.heelMeter < 25) {
      return {
        willing: false,
        reason: `Refused unprovoked attack (Honorable Face ${w.faceMeter})`,
      };
    }
    return { willing: true, reason: 'Backed up their stable' };
  }
  if (action === 'attack_injured') {
    const willing = w.heelMeter >= 25 || w.ruleBreakerLevel >= 2;
    return {
      willing,
      reason: willing ? `Exploited injured opponent (Heel ${w.heelMeter})` : 'Showed sportsmanship toward injured foe',
    };
  }
  if (action === 'steal_title_shot') {
    const willing = w.heelMeter >= 30 && w.loyalty < 65;
    return {
      willing,
      reason: willing ? 'Opportunistic heel ambition' : 'Respected title order',
    };
  }
  // betray_teammate
  const willing = w.loyalty < 42 || (w.heelMeter >= 40 && w.loyalty < 55);
  return {
    willing,
    reason: willing ? 'Low loyalty and ruthless ambition' : 'Remained loyal',
  };
}

export function grantWrestlerXp(w: WrestlerState, xpGain: number): boolean {
  const tpl = WRESTLER_TEMPLATES[w.id];
  if (!tpl) return false;
  w.xp += Math.max(0, Math.round(xpGain));
  let leveled = false;
  while (w.xp >= xpForLevel(w.level)) {
    w.xp -= xpForLevel(w.level);
    w.level += 1;
    w.maxHp += tpl.growth.maxHp;
    w.hp = w.maxHp;
    w.maxSta += tpl.growth.maxSta;
    w.sta = w.maxSta;
    w.strike += tpl.growth.strike;
    w.grapple += tpl.growth.grapple;
    w.def += tpl.growth.def;
    w.spd += tpl.growth.spd;
    leveled = true;
  }
  return leveled;
}
