// The ending played out in the ring, the payout and the result.
import Phaser from 'phaser';
import { callTheFinish, getMatchWinner, isBrawl, rateMatch, type Side } from '../../systems/matchRules';
import { banter } from '../../data/banter';
import { sound } from '../../systems/audio';
import { ensureWrestlerTexture } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import { recordHospitalStays } from '../../systems/hospital';
import { recordMatchInjuries } from '../../systems/injuries';
import { ropesTry, ROYAL } from '../../systems/battleRoyal';
import { REF } from '../MoveStage';
import { bodyX } from './unitRules';
import { finishRule } from './boutRules';
import { firePyro, say, showFloatingText, spawnImpactBurst } from './effects';
import { heaveOver } from './overTheTop';
import { recordFall } from './falls';
import { wait, walk } from './timing';
import type { BoutRulesBout } from './boutRules';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { OverTheTopBout } from './overTheTop';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';
import { awardOpeningRespect, takeOpeningRespect } from './openingConduct';

const TAPS = 3;

/** All this module may touch of the scene. */
export type FinishBout = Pick<
  BattleScene,
  | 'cheatedInMatch'
  | 'exchange'
  | 'finishCall'
  | 'matchToken'
  | 'nearFalls'
  | 'pinSavedIds'
  | 'totalOffensiveMoves'
  | 'turnQueue'
  | 'usedMoves'
  | 'watching'
> &
  BoutRulesBout &
  EffectsBout &
  FallsBout &
  OverTheTopBout &
  TimingBout;

export function checkBattleEnd(bout: FinishBout): boolean {
  if (bout.watching || bout.phase === 'victory' || bout.phase === 'defeat' || bout.phase === 'ending') return true;
  const winner = getMatchWinner({
    rule: finishRule(bout),
    fallWonBy: bout.fallWonBy,
    playersLeft: bout.players.filter((u) => !u.ko).length,
    rivalsLeft: bout.rivals.filter((u) => !u.ko).length,
    lastManStanding: bout.match.isRoyal,
  });
  if (!winner) {
    if (!bout.match.isRoyal || bout.players.some((u) => !u.ko)) return false;
    bout.watching = true;
    void fightOnWithoutYou(bout);
    return true;
  }
  bout.phase = 'ending';
  firePyro(bout);
  void playFinish(bout, winner).then(() => conclude(bout, winner));
  return true;
}

/** Thrown out of a battle royal: the others carry on until one is left. */
export async function fightOnWithoutYou(bout: FinishBout): Promise<void> {
  bout.phase = 'animating';
  bout.activeUnitUid = null;
  bout.turnQueue = [];
  const left = () => bout.rivals.filter((r) => !r.ko);
  for (const r of left()) {
    r.activeSlot = -1;
    r.stance = 'up';
    r.down = false;
    r.climbing = false;
  }
  bout.stage.focus(null);
  bout.stage.refereeHome();
  bout.layoutArena();
  bout.logText = `You are out! ${left().length} men fight on.`;
  bout.emitSnapshot();
  await wait(bout, 1100);
  while (left().length > 1) {
    const { thrower, victim, out } = ropesTry(left(), ROYAL.outChance);
    bout.brawl?.release(thrower, victim);
    await heaveOver(bout, thrower, victim, out);
    if (out) {
      recordFall(bout, 'rival', victim, `${thrower.name} threw ${victim.name} over the top rope`, 'throw', thrower);
      bout.logText = `${thrower.name} threw out ${victim.name}! ${left().length} left.`;
    }
    bout.brawl?.takeBack(thrower, victim);
    bout.stage.focus(null);
    bout.layoutArena();
    bout.emitSnapshot();
    await wait(bout, out ? 600 : 300);
  }
  // the winner stops brawling, or he would be posed over while the referee raises his arm
  bout.brawl?.release(...left());
  bout.phase = 'ending';
  firePyro(bout);
  await playFinish(bout, 'rival');
  await conclude(bout, 'rival');
}

export async function playFinish(bout: FinishBout, winner: Side): Promise<void> {
  const fall = bout.lastFall;
  const team = winner === 'player' ? bout.players : bout.rivals;
  const hero =
    fall?.winner && fall.winner.team === winner && !fall.winner.ko
      ? fall.winner
      : team.find((u) => !u.ko && u.activeSlot >= 0);
  bout.emitSnapshot();
  if (fall?.kind === 'tap') {
    const x = bodyX(fall.loser);
    bout.stage.focus({ x, y: fall.loser.homeY - fall.loser.visibleHeight * 0.4, spread: fall.loser.visibleHeight });
    bout.stage.refereeShows(REF.WAVE);
    // the man on top has let go: he drops out of the hold, onto his face
    fall.loser.sprite?.setAngle(0).setFrame(POSE.FACE_DOWN).setPosition(x, fall.loser.homeY);
    const tapper = fall.loser.sprite;
    for (let i = 0; i < TAPS; i++) {
      // hand up, on its way down, then flat on the mat: the noise comes with the slap
      for (const step of [0, 1]) {
        tapper?.setFrame(POSE.TAP + step);
        await wait(bout, 90);
      }
      tapper?.setFrame(POSE.TAP + 2);
      sound.playSfx('sfx_hit', { volume: 0.9 });
      bout.cameras.main.shake(90, 0.006);
      showFloatingText(
        bout,
        x + (i - 1) * fall.loser.visibleHeight * 0.3,
        fall.loser.homeY - fall.loser.visibleHeight * 0.45,
        'TAP!',
        '#ffd447'
      );
      if (tapper) spawnImpactBurst(bout, x + fall.loser.visibleHeight * 0.4, fall.loser.homeY - 6, 0xffffff, 6);
      await wait(bout, 130);
      tapper?.setFrame(POSE.TAP + 3);
      await wait(bout, 90);
    }
  }
  sound.playSfx('sfx_bell');
  if (isBrawl(bout.match) && (fall?.kind === 'ko' || fall?.kind === 'quit') && fall.winner) {
    bout.finishCall = callTheFinish(fall.kind, fall.winner.name, fall.loser.name);
    bout.cameras.main.shake(350, 0.012);
    bout.cameras.main.flash(250, 255, 236, 150);
    sound.playSfx('sfx_crowd_pop', { volume: 1 });
    bout.emitSnapshot();
    await wait(bout, 1800);
  }
  await wait(bout, 750);
  if (!hero?.sprite) {
    bout.stage.focus(null);
    return;
  }
  if (hero.stance !== 'up') {
    hero.stance = 'up';
    hero.down = false;
  }
  const h = hero.visibleHeight;
  const mid = (bout.ringBox.left + bout.ringBox.right) / 2;
  const floor = Math.min(bout.ringBox.bottom - 4, hero.homeY + h * 0.12);
  hero.sprite.setDepth(1300);
  bout.stage.focus({ x: mid, y: floor - h * 0.5, spread: h });
  await Promise.all([
    walk(bout, hero, mid + h * 0.22, floor, 900),
    bout.stage.refereeTo(mid - h * 0.24, floor, REF.RAISE, 480),
  ]);
  bout.stage.refereeShows(REF.RAISE, false, 1299);
  hero.sprite.setFlipX(false).setFrame(POSE.TAUNT);
  sound.playSfx('sfx_crowd_pop');
  showFloatingText(bout, mid, floor - h * 1.1, 'WINNER!', '#ffd447');
  bout.logText = `THE WINNER: ${hero.name.toUpperCase()}!`;
  bout.emitSnapshot();
  await wait(bout, 1500);
  bout.stage.focus(null);
}

/** Pays out and shows the result, once the ending has played in the ring. */
export function stars(bout: FinishBout, winner: Side): number {
  const men = winner === 'player' ? bout.players : bout.rivals;
  return rateMatch({
    crowdHype: bout.crowdHype,
    winnerHpRatio:
      men.reduce((n, m) => n + m.hp, 0) /
      Math.max(
        1,
        men.reduce((n, m) => n + m.maxHp, 0)
      ),
    exchanges: bout.exchange,
    differentMoves: bout.usedMoves.size,
    nearFalls: bout.nearFalls,
  });
}

/** What the winner does to the man he beat, acted out before the results come up. */
export async function playMoment(bout: FinishBout, kind: 'celebration' | 'humiliation'): Promise<void> {
  const hero =
    bout.lastFall?.winner?.team === 'player' ? bout.lastFall.winner : bout.players.find((p) => !p.ko && !p.down);
  const loser = bout.lastFall?.loser;
  if (!hero?.sprite) return;
  const h = hero.visibleHeight;
  if (kind === 'humiliation' && loser?.sprite && loser.team === 'rival') {
    const x = Phaser.Math.Clamp(bodyX(loser), bout.ringBox.left + h * 0.6, bout.ringBox.right - h * 0.6);
    loser.sprite
      .setVisible(true)
      .setAlpha(1)
      .setAngle(0)
      .setFrame(POSE.FLAT)
      .setPosition(x, loser.homeY)
      .setDepth(1200);
    bout.stage.focus({ x, y: loser.homeY - h * 0.5, spread: h * 1.2 });
    hero.sprite.setDepth(1202);
    await walk(bout, hero, x - h * 0.3, loser.homeY + 2, 900);
    hero.sprite.setFlipX(false).setFrame(POSE.KICK);
    sound.playSfx('sfx_hit');
    await wait(bout, 350);
    hero.sprite.setFrame(POSE.TAUNT);
  } else {
    bout.stage.focus({ x: hero.sprite.x, y: hero.sprite.y - h * 0.5, spread: h });
    hero.sprite.setFrame(POSE.OVERHEAD);
  }
  await say(bout, hero, banter(kind === 'humiliation' ? 'humiliate' : 'celebrate'), 1700);
  bout.stage.focus(null);
}

export async function conclude(bout: FinishBout, winner: Side): Promise<void> {
  const openingRespect = takeOpeningRespect(bout.matchToken);
  const byDisqualification = bout.wonByDisqualification;
  const byCountout = bout.wonByCountout;
  const rating = stars(bout, winner);
  recordHospitalStays(gameState.data, [...bout.players, ...bout.rivals]).forEach((line) => gameState.pushNews(line));
  recordMatchInjuries(gameState.data, bout.players, bout.rivals, bout.match.isRoyal);
  if (winner === 'player') {
    bout.phase = 'victory';
    sound.playSfx('sfx_victory');
    bout.players.forEach((p) => {
      if (!p.ko && p.stance === 'up') p.sprite?.setFrame(POSE.TAUNT);
    });

    const totalHpLeft = bout.players.reduce((s, p) => s + p.hp, 0);
    const totalMaxHp = Math.max(
      1,
      bout.players.reduce((s, p) => s + p.maxHp, 0)
    );
    const participatedIds = bout.players
      .filter((p) => p.activeSlot >= 0 || p.hp < p.maxHp || p.sta < p.maxSta)
      .map((p) => p.templateId);
    const koPlayerIds = bout.players.filter((p) => p.ko).map((p) => p.templateId);
    const reward = gameState.applyMatchVictory(bout.match, {
      totalTurns: Math.max(1, bout.totalTurns),
      totalMoves: Math.max(1, bout.totalOffensiveMoves),
      crowdHype: bout.crowdHype,
      remainingHpRatio: totalHpLeft / totalMaxHp,
      eliminations: bout.gauntletEliminations,
      participatedIds,
      koPlayerIds,
      pinSavedIds: Array.from(bout.pinSavedIds),
      cheatedInMatch: bout.cheatedInMatch,
      byDisqualification,
      byCountout,
      stars: rating,
    });

    const postMatchMoment = gameState.rollPostMatchMoment(openingRespect);
    const openingRespectFace = openingRespect ? awardOpeningRespect(gameState) : undefined;

    // If player won a championship belt, immediately update their sprite to physically wear the Gold Belt!
    if (bout.match.titleTier) {
      bout.players.forEach((p) => {
        const hasBelt = gameState.isWrestlerChampion(p.templateId);
        ensureWrestlerTexture(
          bout.phaserScene,
          p.spriteKey,
          gameState.inStableGear(p.templateId, p.appearance),
          undefined,
          true,
          hasBelt
        );
        p.sprite?.setTexture(p.spriteKey, p.stance === 'down' ? POSE.FLAT : POSE.TAUNT);
      });
    }

    await playMoment(bout, postMatchMoment.kind);

    bout.logText = bout.match.isGauntlet
      ? bout.match.isRoyal
        ? 'BATTLE ROYAL WINNER!! LAST MAN STANDING!!'
        : `GAUNTLET WINNER!! ALL ${bout.rivals.length} RIVALS ELIMINATED!!`
      : byDisqualification
        ? `YOU WIN BY DISQUALIFICATION!${bout.match.titleTier ? ' TITLES DO NOT CHANGE HANDS ON A DQ!' : ''}`
        : byCountout && bout.match.titleTier
          ? 'YOU WIN BY COUNT-OUT! THE CHAMPION KEEPS THE TITLE!'
          : bout.match.titleTier
            ? `NEW ${bout.match.titleTier.toUpperCase()} CHAMPIONS!! ${gameState.data.stableName} CLAIMS THE BELT!!`
            : `VICTORY!! ${bout.match.name.toUpperCase()} WON!`;

    bout.emitSnapshot({
      victory: true,
      gymChapterCompleted: reward.gymChapterCompleted,
      isDQ: byDisqualification,
      finishText: bout.finishText,
      cashEarned: reward.cashEarned,
      xpEarned: reward.xpEarned,
      levelUps: reward.levelUps,
      isChampionship: Boolean(bout.match.isChampionship) && !byDisqualification && !byCountout,
      isGauntlet: Boolean(bout.match.isGauntlet),
      eliminations: bout.gauntletEliminations,
      popSummary: reward.popSummary,
      postMatchMoment,
      openingRespectFace,
    });
    return;
  }

  {
    bout.phase = 'defeat';
    const caught = bout.wonByDisqualification;
    const defeatStakes = gameState.applyMatchDefeat(bout.match, {
      byDisqualification: caught,
      byCountout: bout.wonByCountout,
    });
    const openingRespectFace = openingRespect ? awardOpeningRespect(gameState) : undefined;
    bout.logText = `DEFEATED! Lost $${defeatStakes.cashLost}${
      defeatStakes.departedWrestlerName ? ` & ${defeatStakes.departedWrestlerName} quit the stable!` : '!'
    }`;
    bout.emitSnapshot({
      victory: false,
      isDQ: caught,
      finishText: bout.finishText,
      cashEarned: 0,
      xpEarned: 0,
      levelUps: [],
      isChampionship: false,
      isGauntlet: Boolean(bout.match.isGauntlet),
      eliminations: bout.gauntletEliminations,
      defeatStakes,
      openingRespectFace,
    });
  }
}
