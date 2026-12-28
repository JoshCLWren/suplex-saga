// Throwing men over the top rope: gauntlets and battle royals.
import Phaser from 'phaser';
import { throwOutChance } from '../../systems/matchRules';
import { banter } from '../../data/banter';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import { otherMenFight, ROYAL, whoJoinsIn } from '../../systems/battleRoyal';
import type { CombatUnit } from './types';
import { THROW_STAMINA, APRON_DEPTH, ENTRANT_REWARD, TALK_CHANCE, HYPE } from './tuning';
import { addCrowdHype, recordFall } from './falls';
import { applyUnitFacing, goHome, setIdleExpression } from './posing';
import { conditionOf } from './unitRules';
import { mouthOff, say, showFloatingText, spawnImpactBurst } from './effects';
import { tween, wait, walk } from './timing';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { PosingBout } from './posing';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';
import { matchActors } from '../three/matchActors';

const THROW_HEAVES = 3;

/** All this module may touch of the scene. */
export type OverTheTopBout = Pick<
  BattleScene,
  | 'activeUnitUid'
  | 'brawl'
  | 'emitSnapshot'
  | 'finishTurn'
  | 'gauntletEliminations'
  | 'layoutArena'
  | 'match3d'
  | 'phase'
  | 'scale'
> &
  EffectsBout &
  FallsBout &
  PosingBout &
  TimingBout;

/** The only way out of a gauntlet, for either side. */
export async function executeThrowOut(bout: OverTheTopBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  const joiner = whoJoinsIn(otherMen(bout));
  const chance = throwOutChance(conditionOf(target)) + (joiner?.assists ? ROYAL.assistBonus : 0);
  const thrown = (!joiner || joiner.assists) && Math.random() < chance;
  attacker.sta = Math.max(0, attacker.sta - THROW_STAMINA);
  bout.phase = 'animating';
  if (joiner) bout.brawl?.release(joiner.man);
  await heaveOver(bout, attacker, target, thrown, joiner);
  if (joiner) bout.brawl?.takeBack(joiner.man);
  if (thrown) eliminated(bout, attacker, target);
  stayPut(attacker, ...(thrown ? [] : [target]));
  bout.finishTurn(attacker);
}

export function stayPut(...men: CombatUnit[]): void {
  for (const m of men) m.homeX = m.sprite?.x ?? m.homeX;
}

/** Another man runs over: he lends a hand, or he breaks it up. */
export async function joinIn(
  bout: OverTheTopBout,
  man: CombatUnit,
  assists: boolean,
  attacker: CombatUnit,
  target: CombatUnit,
  dir: 1 | -1
): Promise<void> {
  const s = man.sprite;
  const a = attacker.sprite;
  const t = target.sprite;
  if (!s || !a || !t) return;
  bout.logText = assists ? `${man.name} helps heave ${target.name} out!` : `${man.name} breaks it up!`;
  bout.emitSnapshot();
  s.setDepth(a.depth + 1);
  await walk(bout, man, a.x - dir * man.visibleHeight * (assists ? 0.22 : 0.42), a.y);
  s.setFlipX(dir < 0);
  if (assists) {
    s.setFrame(POSE.HEAVE);
    void say(bout, man, banter('assist'), 700);
    for (let i = 0; i < 2; i++) await tween(bout, { targets: [a, s], x: `+=${dir * 5}`, duration: 150, yoyo: true });
    return;
  }
  s.setFrame(POSE.STRIKE);
  a.setFrame(POSE.HURT);
  sound.playSfx('sfx_hit');
  spawnImpactBurst(bout, a.x, a.y - attacker.visibleHeight * 0.7, 0xffd447, 8);
  await say(bout, man, banter('breakup'), 650);
}

/** Drives him back to the ropes, heaves, and he either sails over or hangs on. */
export async function heaveOver(
  bout: OverTheTopBout,
  attacker: CombatUnit,
  target: CombatUnit,
  thrown: boolean,
  joiner?: { man: CombatUnit; assists: boolean } | null
): Promise<void> {
  const a = attacker.sprite;
  const t = target.sprite;
  if (!a || !t) return;
  const tall = target.visibleHeight;
  const floor = Phaser.Math.Clamp(target.homeY, bout.ringBox.top, bout.ringBox.bottom);
  // over whichever side he is nearer to, never across the whole ring
  const dir = t.x < (bout.ringBox.left + bout.ringBox.right) / 2 ? -1 : 1;
  const leftRope = bout.stage.ring.ropeAt?.(floor) ?? bout.ringBox.left;
  const ropeX = (dir > 0 ? bout.ringBox.left + bout.ringBox.right - leftRope : leftRope) - dir * tall * 0.08;
  bout.logText = `${attacker.name} drags ${target.name} to the ropes!`;
  bout.emitSnapshot();

  // Grab him where he is and run him backwards
  a.setFlipX(dir < 0)
    .setFrame(POSE.WALK_1)
    .setAngle(0);
  await walk(bout, attacker, t.x - dir * tall * 0.42, floor);
  a.setFlipX(dir < 0);
  bout.stage.focus({ x: ropeX - dir * tall * 0.4, y: floor - tall * 0.6, spread: tall * 1.3 });
  a.setDepth(26 + Math.round(floor));
  t.setDepth(25 + Math.round(floor));
  const drive = [walk(bout, attacker, ropeX - dir * tall * 0.4, floor), walk(bout, target, ropeX, floor)];
  // he is going backwards: still facing the man pushing him
  t.setFlipX(dir > 0);
  a.setFlipX(dir < 0);
  await Promise.all(drive);
  a.setFlipX(dir < 0).setFrame(POSE.REACH);
  t.setFlipX(dir > 0).setFrame(POSE.HURT);
  sound.playSfx('sfx_hit');

  // The struggle: one heaves, the other has his arms hooked over the rope
  t.setFrame(POSE.CLING);
  a.setFrame(POSE.HEAVE);
  for (let i = 0; i < THROW_HEAVES; i++) {
    bout.tweens.add({ targets: a, x: a.x + dir * tall * 0.05, duration: 170, yoyo: true });
    await tween(bout, {
      targets: t,
      y: floor - tall * (0.07 + i * 0.05),
      angle: dir * (6 + i * 5),
      duration: 170,
      yoyo: true,
    });
    if (i === 0) void mouthOff(bout, target, 'hangon', TALK_CHANCE.hangon);
  }

  if (joiner) await joinIn(bout, joiner.man, joiner.assists, attacker, target, dir);

  a.setFrame(POSE.OVERHEAD);
  matchActors(bout.match3d)?.launchThrow(attacker.team === 'player', thrown);
  if (!thrown) {
    // Over he goes, but his hands never leave the rope
    t.setDepth(APRON_DEPTH + 3).setFrame(POSE.HANG);
    await tween(bout, { targets: t, x: ropeX + dir * tall * 0.24, y: floor + tall * 0.14, angle: 0, duration: 260 });
    sound.playSfx('sfx_timing_miss');
    bout.logText = `${target.name} hangs on and pulls himself back in!`;
    showFloatingText(bout, t.x, t.y - tall * 1.1, 'HE HELD ON!', '#ff7675');
    bout.emitSnapshot();
    await tween(bout, { targets: t, angle: dir * 7, duration: 220, yoyo: true });
    t.setFrame(POSE.AIRBORNE).setDepth(25 + Math.round(floor));
    await tween(bout, { targets: t, x: ropeX - dir * tall * 0.3, y: floor, duration: 300, ease: 'Sine.easeOut' });
    return;
  }

  const outX = ropeX + dir * tall * 0.72;
  bout.balloon?.destroy();
  t.setFrame(POSE.THROWN);
  await tween(bout, {
    targets: t,
    x: ropeX + dir * tall * 0.3,
    y: floor - tall * 0.62,
    angle: dir * 24,
    duration: 240,
    ease: 'Quad.easeOut',
  });
  t.setDepth(APRON_DEPTH + 3);
  await tween(bout, {
    targets: t,
    x: outX,
    y: floor + tall * 0.3,
    angle: dir * 50,
    duration: 260,
    ease: 'Quad.easeIn',
  });
  t.setAngle(0).setFrame(POSE.FLAT);
  sound.playSfx('sfx_slam');
  sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
  bout.cameras.main.shake(220, 0.012);
  showFloatingText(bout, outX - dir * tall * 0.4, floor - tall * 0.9, 'OVER THE TOP!', '#ffd447');
  a.setFrame(POSE.TAUNT);
  await wait(bout, 620);
  await tween(bout, { targets: t, alpha: 0, duration: 200 });
  t.setVisible(false).setAlpha(1);
  target.shadow?.setVisible(false);
}

/** Counts a man thrown over the top, and lets the next one in. */
export function eliminated(bout: OverTheTopBout, attacker: CombatUnit, target: CombatUnit): void {
  const freedSlot = target.activeSlot;
  recordFall(bout, attacker.team, target, `${attacker.name} threw ${target.name} over the top rope`, 'throw', attacker);
  if (target.team === 'rival') {
    bout.gauntletEliminations += 1;
    addCrowdHype(bout, HYPE.elimination);
    // Adrenaline for surviving another entrant
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + ENTRANT_REWARD.hp);
    attacker.sta = Math.min(attacker.maxSta, attacker.sta + ENTRANT_REWARD.stamina);
    const next = bout.rivals.find((u) => !u.ko && u.activeSlot < 0);
    if (next && freedSlot >= 0) bringIn(bout, next, freedSlot);
    bout.logText = `ELIMINATED (${bout.rivals.filter((r) => r.ko).length}/${bout.rivals.length})! ${
      next
        ? bout.brawl
          ? `Now ${next.name} turns on you!`
          : `${next.name} storms into the ring!`
        : 'LAST WRESTLER STANDING!!'
    }`;
  } else {
    bout.logText = `${target.name.toUpperCase()} GOES OVER THE TOP ROPE! ELIMINATED!`;
  }
  bout.emitSnapshot();
}

/** Puts a waiting wrestler in the ring and has him run in from his side. */
export function bringIn(bout: OverTheTopBout, u: CombatUnit, slot: number): void {
  u.activeSlot = slot;
  const stood = u.sprite && { x: u.sprite.x, y: u.sprite.y };
  bout.layoutArena();
  const spr = u.sprite;
  if (!spr) return;
  // in a battle royal he is already in the ring: he walks over from where he stands
  if (bout.brawl && stood) {
    spr.setPosition(stood.x, stood.y);
    goHome(bout, u, 900);
    return;
  }
  const fromX = u.team === 'rival' ? bout.scale.width + u.visibleHeight * 0.4 : -u.visibleHeight * 0.4;
  spr.setPosition(fromX, u.homeY);
  void walk(bout, u, u.homeX, u.homeY, 900).then(() => {
    applyUnitFacing(u);
    setIdleExpression(u);
  });
}

/** Everyone in the ring who is not in the fight whose turn it is. */
export function otherMen(bout: OverTheTopBout): CombatUnit[] {
  return bout.brawl ? bout.rivals.filter((r) => !r.ko && r.activeSlot < 0) : [];
}

/** Between turns the others try to throw each other out. */
export async function othersFight(bout: OverTheTopBout): Promise<void> {
  const go = otherMenFight(otherMen(bout));
  if (!go || !bout.brawl) return;
  const { thrower, victim, out } = go;
  bout.phase = 'animating';
  bout.activeUnitUid = null;
  bout.brawl.release(thrower, victim);
  await heaveOver(bout, thrower, victim, out);
  if (out)
    recordFall(bout, 'rival', victim, `${thrower.name} threw ${victim.name} over the top rope`, 'throw', thrower);
  if (out)
    bout.logText = `${thrower.name} threw out ${victim.name}! ${bout.rivals.filter((r) => !r.ko).length} left to beat.`;
  bout.brawl.takeBack(thrower, victim);
  bout.stage.focus(null);
  bout.layoutArena();
  bout.emitSnapshot();
  await wait(bout, out ? 700 : 350);
}
