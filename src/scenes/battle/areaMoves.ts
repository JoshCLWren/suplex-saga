// Fights outside a ring: the surroundings and the supermarket shelves.
import { getMove } from '../../data/moves';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import { FOOD, FOOD_HIT_CHANCE, FOOD_SPLAT, FOOD_STAMINA, pickFood } from '../../systems/food';
import type { CombatUnit } from './types';
import {
  AREA_STAMINA,
  AREA_SECOND_WIND,
  AREA_POWER,
  VAULT_LOOT_CASH,
  LEAD_PIPE_DEF,
  MOMENTUM_GAIN,
  HYPE,
} from './tuning';
import { addCrowdHype, knockDown } from './falls';
import { applyUnitFacing } from './posing';
import { bodyX, gainMomentum } from './unitRules';
import { hitDamage } from './strikes';
import { pickUp } from './cheating';
import { showFloatingText } from './effects';
import { wait, walk } from './timing';
import type { CheatingBout } from './cheating';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { StrikesBout } from './strikes';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type AreaMovesBout = Pick<BattleScene, 'bankTurnsLeft'> &
  CheatingBout &
  EffectsBout &
  FallsBout &
  StrikesBout &
  TimingBout;

export async function areaMove(bout: AreaMovesBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  attacker.sta = Math.max(0, attacker.sta - AREA_STAMINA);
  let name = 'Trash Can Smash';
  let weapon: string | undefined = 'Trash Can';
  let power: number = AREA_POWER.plain;
  const area = bout.match.areaMatchType;
  if (area === 'vault_heist') {
    name = 'Vault Hammer Smash';
    weapon = 'Sledgehammer';
    power = bout.bankTurnsLeft > 0 ? AREA_POWER.vaultOpen : AREA_POWER.plain;
    if (bout.bankTurnsLeft > 0) {
      gameState.data.cash += VAULT_LOOT_CASH;
      showFloatingText(
        bout,
        attacker.homeX,
        attacker.homeY - attacker.visibleHeight,
        `+$${VAULT_LOOT_CASH} LOOT!`,
        '#ffd447'
      );
    }
  } else if (area === 'cellblock_brawl') {
    name = 'Lead Pipe Shot';
    weapon = 'Lead Pipe';
    target.def = Math.max(LEAD_PIPE_DEF.floor, target.def - LEAD_PIPE_DEF.loss);
  } else attacker.sta = Math.min(attacker.maxSta, attacker.sta + AREA_SECOND_WIND);
  if (weapon) await pickUp(bout, attacker, weapon, 'grabs');
  await bout.performMove(attacker, target, getMove(weapon ?? 'Snap Suplex'), {
    name,
    power,
    free: true,
    special: true,
    weapon,
  });
  attacker.holding = undefined;
  bout.finishTurn(attacker);
}

/** He walks back to the shelves, pulls something off and throws it from there. */
export async function throwFood(bout: AreaMovesBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  attacker.sta = Math.max(0, attacker.sta - FOOD_STAMINA);
  const cell = pickFood(Math.random());
  const food = FOOD[cell];
  const a = attacker.sprite;
  const t = target.sprite;
  if (!a || !t) return bout.finishTurn(attacker);
  const tall = attacker.visibleHeight;
  bout.logText = `${attacker.name} pulls a ${food.name} off the shelf!`;
  bout.emitSnapshot();

  // the shelves are along the back of the floor
  await walk(bout, attacker, a.x, bout.ringBox.top + tall * 0.08, 600);
  a.setFlipX(t.x < a.x);
  a.setFrame(POSE.REACH);
  await wait(bout, 260);
  const side = t.x < a.x ? -1 : 1;
  a.setFrame(POSE.OVERHEAD);
  const item = bout.add
    .sprite(a.x, a.y - tall * 1.02, 'food', cell)
    .setScale((food.size * tall) / 180)
    .setDepth(60);
  await wait(bout, 320);

  const hit = Math.random() < FOOD_HIT_CHANCE;
  const down = target.stance === 'down';
  const aim = {
    x: bodyX(target) + (hit ? 0 : side * target.visibleHeight * 0.7),
    y: target.homeY - target.visibleHeight * (!hit || down ? 0.1 : 0.72),
  };
  a.setFrame(POSE.STRIKE);
  sound.playSfx('sfx_timing_miss', { volume: 0.4 });
  const from = { x: item.x, y: item.y };
  const flight = { k: 0 };
  await new Promise<void>((done) => {
    bout.tweens.add({
      targets: flight,
      k: 1,
      duration: 420,
      onUpdate: () => {
        const k = flight.k;
        item.setPosition(
          from.x + (aim.x - from.x) * k,
          from.y + (aim.y - from.y) * k - Math.sin(Math.PI * k) * tall * 0.3
        );
        item.setAngle(side * 360 * k);
      },
      onComplete: () => done(),
    });
  });
  item
    .setFrame(FOOD_SPLAT + cell)
    .setAngle(0)
    .setScale(item.scaleX * 1.5);
  sound.playSfx('sfx_hit', { volume: 0.8 });

  if (hit) {
    const { dmg } = hitDamage(bout, attacker, target, getMove('Trash Can'), food.power, true);
    target.hp = Math.max(0, target.hp - dmg);
    if (!down) t.setFrame(POSE.HURT);
    showFloatingText(bout, bodyX(target), target.homeY - target.visibleHeight * 0.9, `-${dmg}`, '#ff6b6b');
    gainMomentum(attacker, MOMENTUM_GAIN.food);
    addCrowdHype(bout, HYPE.food);
    bout.logText = `SPLAT! ${attacker.name} nails ${target.name} with the ${food.name}! ${dmg} DMG`;
    if (target.hp <= 0) knockDown(bout, target);
  } else {
    bout.logText = `The ${food.name} sails past ${target.name}!`;
  }
  bout.emitSnapshot();
  await wait(bout, 650);

  // the mess stays on the floor until the clerk gets to it
  item.setPosition(item.x, target.homeY - (food.size * tall) / 3).setDepth(6);
  bout.splats.push(item);
  if (hit && !down && target.hp > 0) t.setFrame(POSE.IDLE);
  await walk(bout, attacker, attacker.homeX, attacker.homeY, 500);
  applyUnitFacing(attacker);
  a.setFrame(POSE.IDLE);
  bout.finishTurn(attacker);
}
