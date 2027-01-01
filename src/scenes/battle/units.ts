// Turns the booked men into the units that fight: their numbers, gear and starting state.
import type Phaser from 'phaser';
import { rivalEdge } from '../../systems/matchRules';
import { START_MOMENTUM } from '../../systems/moveRules';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { ensureWrestlerTexture } from '../../systems/characterRenderer';
import { gameState } from '../../systems/gameState';
import { conditioningStamina } from '../../systems/gymDrills';
import { boutInjury } from '../../systems/injuries';
import type { MatchDef } from '../../types';
import type { CombatUnit } from './types';
import { usesApron } from './boutRules';
import { playerMatchTemplate, rivalMatchAppearance } from './bookedModels';
import { NECK_INJURY, KOWAL_STAMINA, MIN_MAX_STAMINA } from './tuning';

/** The player's stable, strictly as many as the match was booked for (no apron or tag bench beyond it). */
export function buildPlayerUnits(scene: Phaser.Scene, match: MatchDef): CombatUnit[] {
  const apron = usesApron({ match });
  const roster = gameState.getActiveRoster();
  const playerMaxSlots = Math.max(1, match.playerSlots ?? match.activeSlots);
  const matchPlayers = roster.slice(0, playerMaxSlots);
  const coachKowalPenalty = gameState.data.activeManagerId === 'coach_kowal' ? KOWAL_STAMINA : 1.0;

  return matchPlayers.map((w, idx): CombatUnit => {
    const tpl = playerMatchTemplate(w.id);
    const hasBelt = gameState.isWrestlerChampion(w.id);
    ensureWrestlerTexture(
      scene,
      tpl.spriteKey,
      gameState.inStableGear(w.id, tpl.appearance),
      undefined,
      true,
      hasBelt,
      Boolean(gameState.data.gym)
    );
    const base = match.practice ? tpl.baseStats : w;
    const neckPenaltyAtk = !match.practice && w.neckInjury ? NECK_INJURY.attack : 1.0;
    const neckPenaltySta = !match.practice && w.neckInjury ? NECK_INJURY.stamina : 1.0;
    const maxSta = Math.max(
      MIN_MAX_STAMINA,
      match.practice
        ? base.maxSta
        : Math.round(w.maxSta * neckPenaltySta * coachKowalPenalty) + conditioningStamina(gameState.data, w.id)
    );
    return {
      uid: `p_${w.id}`,
      team: 'player',
      templateId: w.id,
      name: tpl.name,
      styles: tpl.styles ?? ['Strong Style'],
      spriteKey: tpl.spriteKey,
      nativeFacing: 'right',
      heightScale: tpl.heightScale ?? 1.0,
      unitScale: 1.5,
      visibleHeight: 170,
      appearance: tpl.appearance,
      hp: base.maxHp,
      maxHp: base.maxHp,
      sta: maxSta,
      maxSta,
      strike: Math.round(base.strike * neckPenaltyAtk),
      grapple: Math.round(base.grapple * neckPenaltyAtk),
      def: base.def,
      spd: base.spd,
      guarding: false,
      tauntBuff: false,
      ko: false,
      down: false,
      downChances: 0,
      stance: 'up',
      stunned: 0,
      momentum: START_MOMENTUM,
      lieX: 0,
      lieFace: 'up',
      climbing: false,
      neckInjury: !match.practice && w.neckInjury,
      loyalty: w.loyalty,
      injury: match.practice ? null : boutInjury(w.injuries),
      activeSlot: idx,
      turnsIn: 0,
      onApron: apron && idx > 0,
      moves: tpl.moves,
      homeX: 0,
      homeY: 0,
    };
  });
}

/** The other side. A gauntlet keeps all its entrants queued; every other format spawns exactly its slots. */
export function buildRivalUnits(scene: Phaser.Scene, match: MatchDef): CombatUnit[] {
  const apron = usesApron({ match });
  const rivalMaxSlots = Math.max(1, match.rivalSlots ?? match.activeSlots);
  const matchRivals = match.isGauntlet ? match.rivals : match.rivals.slice(0, rivalMaxSlots);
  const edge = rivalEdge(gameState.data.wins);
  return matchRivals.map((r, idx): CombatUnit => {
    const tpl = WRESTLER_TEMPLATES[r.id];
    const own = rivalMatchAppearance(r);
    // Men in street clothes or uniform wear those, whatever their stable
    const app = gameState.inStableGear(r.id, own);
    const maxHp = match.practice || match.isGauntlet ? r.maxHp : Math.round(r.maxHp * edge.hp);
    const texKey = r.spriteKey || `wrestler_tex_${r.id}`;
    const hasBelt = gameState.isWrestlerChampion(r.id);
    ensureWrestlerTexture(scene, texKey, app, undefined, true, hasBelt, Boolean(gameState.data.gym));
    return {
      uid: `r_${r.id}_${idx}`,
      team: 'rival',
      templateId: r.id,
      name: r.name,
      styles: r.styles ?? tpl?.styles ?? ['Strong Style'],
      spriteKey: texKey,
      nativeFacing: 'right',
      heightScale: r.heightScale ?? 1.0,
      unitScale: 1.5,
      visibleHeight: 170,
      appearance: app,
      hp: maxHp,
      maxHp,
      sta: r.maxSta,
      maxSta: r.maxSta,
      strike: r.strike,
      grapple: r.grapple,
      def: r.def,
      spd: r.spd,
      guarding: false,
      tauntBuff: false,
      ko: false,
      down: false,
      downChances: 0,
      stance: 'up',
      stunned: 0,
      momentum: START_MOMENTUM,
      lieX: 0,
      lieFace: 'up',
      climbing: false,
      neckInjury: false,
      loyalty: 100,
      injury: match.practice ? null : boutInjury(gameState.data.wrestlers[r.id]?.injuries ?? []),
      activeSlot: idx < rivalMaxSlots ? idx : -1,
      turnsIn: 0,
      onApron: apron && idx > 0,
      moves: tpl?.moves ?? [],
      signatureName: r.signatureName,
      signatureIsHold: r.signatureIsHold,
      homeX: 0,
      homeY: 0,
    };
  });
}
