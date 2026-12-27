// A rival stable running in from the back.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { ensureWrestlerTexture } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import type { AmbushCandidate } from '../../systems/worldSimulation';
import type { WrestlerTemplate } from '../../types';
import type { CombatUnit } from './types';
import { addCrowdHype } from './falls';
import { applyUnitFacing, setIdleExpression } from './posing';
import { flashDamage, say, showFloatingText, spawnImpactBurst } from './effects';
import { tween, wait, walk } from './timing';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';
import { RUN_IN_DAMAGE, HYPE } from './tuning';

/** All this module may touch of the scene. */
export type RunInBout = Pick<BattleScene, 'emitSnapshot' | 'phase' | 'scale' | 'startTurns'> &
  EffectsBout &
  FallsBout &
  TimingBout;

export function triggerCompetingStableAmbush(bout: RunInBout, candidate: AmbushCandidate): void {
  bout.phase = 'animating';
  const ambusherTpl = WRESTLER_TEMPLATES[candidate.wrestlerId];
  const activePlayers = bout.players.filter((p) => !p.ko && !p.down && p.activeSlot >= 0 && !p.onApron);
  const victim = activePlayers[Math.floor(Math.random() * activePlayers.length)];

  if (!victim || !ambusherTpl) {
    bout.startTurns();
    return;
  }

  sound.playSfx('sfx_bell');
  sound.playSfx('sfx_crowd_pop', { volume: 0.8 });
  bout.logText = `RUN-IN! ${ambusherTpl.name} of ${candidate.stableName} is coming for ${victim.name}!`;
  addCrowdHype(bout, HYPE.runIn);
  bout.emitSnapshot();
  void runIn(bout, candidate, ambusherTpl, victim);
}

/** Runs in, says who sent him and why, lays the man out, and leaves through the ropes. */
export async function runIn(
  bout: RunInBout,
  candidate: AmbushCandidate,
  who: WrestlerTemplate,
  victim: CombatUnit
): Promise<void> {
  ensureWrestlerTexture(bout.phaserScene, who.spriteKey, who.appearance);
  const h = victim.visibleHeight;
  const spr = bout.add
    .sprite(bout.scale.width + h, victim.homeY, who.spriteKey, POSE.WALK_1)
    .setOrigin(0.5, victim.sprite?.originY ?? 1)
    .setScale(Math.abs(victim.sprite?.scaleY ?? 1))
    .setFlipX(true)
    .setDepth(26 + Math.round(victim.homeY));
  const body = { sprite: spr, visibleHeight: h };
  await walk(bout, body, victim.homeX + h * 1.15, victim.homeY, 900, true);
  spr.setFrame(POSE.IDLE);
  bout.stage.focus({ x: victim.homeX + h * 0.5, y: victim.homeY - h * 0.5, spread: h * 1.2 });
  const why =
    bout.match.titleTier || gameState.data.champion
      ? `That belt belongs to ${candidate.stableName}!`
      : `${candidate.stableName} runs this town. Remember it!`;
  await say(bout, body, why, 1900);

  spr.setFrame(POSE.WIND_UP);
  await wait(bout, 180);
  await tween(bout, { targets: spr, x: victim.homeX + h * 0.5, duration: 130 });
  spr.setFrame(POSE.CLOTHESLINE);
  const dmg = Math.max(RUN_IN_DAMAGE.floor, Math.round(victim.maxHp * RUN_IN_DAMAGE.hpShare));
  victim.hp = Math.max(1, victim.hp - dmg);
  victim.climbing = false; // a hit from behind knocks him off the cage
  victim.stance = 'up';
  applyUnitFacing(victim);
  victim.sprite?.setPosition(victim.homeX, victim.homeY).setFrame(POSE.HURT);
  sound.playSfx('sfx_slam');
  bout.cameras.main.shake(200, 0.014);
  spawnImpactBurst(bout, victim.homeX, victim.homeY - h * 0.6, 0xff4757, 18);
  if (victim.sprite) flashDamage(bout, victim.sprite);
  showFloatingText(bout, victim.homeX, victim.homeY - h * 1.05, `-${dmg}`, '#ff4757');
  bout.logText = `${who.name} blindsides ${victim.name}! That's ${candidate.stableName}'s doing!`;
  bout.emitSnapshot();
  await wait(bout, 900);
  bout.stage.focus(null);
  await walk(bout, body, bout.scale.width + h, victim.homeY, 800, true);
  spr.destroy();
  setIdleExpression(victim);
  bout.startTurns();
}
