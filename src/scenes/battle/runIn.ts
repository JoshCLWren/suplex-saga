// Somebody running in from the back: a rival stable's ambush, or a friend on your side.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { ensureWrestlerTexture, waitForWrestlerFrames, waitForWrestlerTexture } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import type { AmbushCandidate } from '../../systems/worldSimulation';
import type { Friend } from '../../systems/friendlyRunIn';
import { recordOverworldAssist } from '../../systems/relationships';
import type { WrestlerTemplate } from '../../types';
import type { CombatUnit } from './types';
import { addCrowdHype } from './falls';
import { canBeHit } from './standing';
import { applyUnitFacing, setIdleExpression } from './posing';
import { flashDamage, say, showFloatingText, spawnImpactBurst } from './effects';
import { tween, wait, walk } from './timing';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';
import { RUN_IN_DAMAGE, HYPE } from './tuning';

/** All this module may touch of the scene. */
export type RunInBout = Pick<BattleScene, 'emitSnapshot' | 'match' | 'matchToken' | 'phase' | 'scale' | 'startTurns'> &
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

  sound.playSfx('sfx_crowd_pop', { volume: 0.8 });
  bout.logText = `RUN-IN! ${ambusherTpl.name} of ${candidate.stableName} is coming for ${victim.name}!`;
  addCrowdHype(bout, HYPE.runIn);
  bout.emitSnapshot();
  const why =
    bout.match.titleTier || gameState.data.champion
      ? `That belt belongs to ${candidate.stableName}!`
      : `${candidate.stableName} runs this town. Remember it!`;
  const log = `${ambusherTpl.name} blindsides ${victim.name}! That's ${candidate.stableName}'s doing!`;
  void runIn(bout, { words: why, log }, ambusherTpl, victim);
}

/** What he says when he gets there, and what the board says once he has hit. */
export interface Told {
  words: string;
  log: string;
}

/** A man on your side lays out one of theirs, and thinks better of you for it. False when there is nobody to hit. */
export function triggerFriendlyRunIn(bout: RunInBout, friend: Friend): boolean {
  const tpl = WRESTLER_TEMPLATES[friend.wrestlerId];
  const standing = bout.rivals.filter(canBeHit);
  // a man with bad blood goes for that man or nobody; one courting you takes anyone
  const victim = friend.against
    ? standing.find((r) => r.templateId === friend.against)
    : standing[Math.floor(Math.random() * standing.length)];
  if (!victim || !tpl) return false;

  bout.phase = 'animating';
  sound.playSfx('sfx_crowd_pop', { volume: 0.8 });
  bout.logText = `RUN-IN! ${tpl.name} of ${friend.stableName} is coming for ${victim.name}!`;
  addCrowdHype(bout, HYPE.runIn);
  const captain = gameState.data.rosterIds[0];
  if (captain) recordOverworldAssist(gameState.data, friend.wrestlerId, captain, 'Ran in to help in a match');
  bout.emitSnapshot();
  void runIn(
    bout,
    {
      words: friend.against ? `${victim.name}! I owe you one!` : `${friend.stableName} could use a man like you!`,
      log: `${tpl.name} blindsides ${victim.name}! ${friend.stableName} is on your side tonight.`,
    },
    tpl,
    victim
  );
  return true;
}

/** Runs in, says why, lays the man out, and leaves through the ropes. */
export async function runIn(bout: RunInBout, told: Told, who: WrestlerTemplate, victim: CombatUnit): Promise<void> {
  const match = bout.match;
  const token = bout.matchToken;
  const stillHere = () => {
    if (bout.match !== match) return false;
    if (token !== undefined && bout.matchToken !== token) return false;
    if (bout.phaserScene && !bout.phaserScene.scene.isActive()) return false;
    if (victim.sprite && victim.sprite.active === false) return false;
    return true;
  };
  ensureWrestlerTexture(bout.phaserScene, who.spriteKey, who.appearance);
  await waitForWrestlerTexture(who.spriteKey);
  if (!stillHere()) return;
  await waitForWrestlerFrames(who.spriteKey, [POSE.WALK_1, POSE.IDLE, POSE.WIND_UP, POSE.CLOTHESLINE]);
  if (!stillHere()) return;
  if (victim.spriteKey) {
    await waitForWrestlerFrames(victim.spriteKey, [POSE.HURT]);
    if (!stillHere()) return;
  }
  const h = victim.visibleHeight;
  const spr = bout.add
    .sprite(bout.scale.width + h, victim.homeY, who.spriteKey, POSE.WALK_1)
    .setOrigin(0.5, victim.sprite?.originY ?? 1)
    .setScale(Math.abs(victim.sprite?.scaleY ?? 1))
    .setFlipX(true)
    .setDepth(26 + Math.round(victim.homeY));
  const drop = () => {
    if (spr.active !== false) spr.destroy();
  };
  const body = { sprite: spr, visibleHeight: h };
  await walk(bout, body, victim.homeX + h * 1.15, victim.homeY, 900, true);
  if (!stillHere()) return drop();
  spr.setFrame(POSE.IDLE);
  bout.stage.focus({ x: victim.homeX + h * 0.5, y: victim.homeY - h * 0.5, spread: h * 1.2 });
  await say(bout, body, told.words, 1900);
  if (!stillHere()) return drop();

  spr.setFrame(POSE.WIND_UP);
  await wait(bout, 180);
  if (!stillHere()) return drop();
  await tween(bout, { targets: spr, x: victim.homeX + h * 0.5, duration: 130 });
  if (!stillHere()) return drop();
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
  bout.logText = told.log;
  bout.emitSnapshot();
  await wait(bout, 900);
  if (!stillHere()) return drop();
  bout.stage.focus(null);
  await walk(bout, body, bout.scale.width + h, victim.homeY, 800, true);
  if (!stillHere()) return drop();
  spr.destroy();
  setIdleExpression(victim);
  bout.startTurns();
}
