// What a manager does from ringside.
import { isNoDqMatch, RIVAL_CAUGHT_CHANCE } from '../../systems/matchRules';
import { banter } from '../../data/banter';
import { getMove } from '../../data/moves';
import { MANAGERS } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { MANAGER_PLAY, managerPlay } from '../../systems/managerPlay';
import { REF } from '../MoveStage';
import type { CombatUnit } from './types';
import { disqualify, refCatches } from './cheating';
import { cheapShot } from './floorCheapShot';
import { foesOf } from './unitRules';
import { say, showFloatingText } from './effects';
import { KNUX_STAMINA_DAMAGE } from './tuning';
import type { CheatingBout } from './cheating';
import type { EffectsBout } from './effects';
import type { BattleScene } from '../BattleScene';
import { matchActors } from '../three/matchActors';
import { MAX_MOMENTUM } from '../../systems/moveRules';

const STAFF_NAMES: Record<string, string> = Object.fromEntries(MANAGERS.map((m) => [m.id, m.name]));

/** All this module may touch of the scene. */
export type CornerBout = Pick<
  BattleScene,
  'knuckles' | 'knuxSpent' | 'ringside' | 'outside' | 'players' | 'rivals' | 'match3d'
> &
  CheatingBout &
  EffectsBout;

/** His manager picks his moment: a word in his ear, the referee's back turned, or something slipped to him. */
export async function managerTurn(bout: CornerBout, u: CombatUnit): Promise<void> {
  const corner = bout.ringside.at(u.team);
  if (!corner || !u.sprite || u.stance !== 'up' || u.climbing || bout.match.areaMatchType) return;
  // on the floor the only thing he does is hit the other man, and only when both are out there
  const target = bout.outside.has(u.uid) ? foesOf(bout, u).find((f) => bout.outside.has(f.uid)) : undefined;
  if (bout.outside.size > 0 && !target) return;
  const play = managerPlay(
    corner.managerId,
    {
      turn: bout.totalTurns,
      staminaRatio: u.sta / Math.max(1, u.maxSta),
      knuxSpent: bout.knuxSpent.has(u.team),
      refereed: !isNoDqMatch(bout.match),
      floored: !!target,
    },
    Math.random()
  );
  if (!play) return;
  const actors = matchActors(bout.match3d);
  actors?.managerAct(
    u.team === 'player',
    play === 'trip' ? 'jab' : play === 'pep' ? 'clap' : play === 'distract' ? 'argue' : 'knux'
  );
  const back = bout.phase;
  bout.phase = 'animating';
  const tall = u.visibleHeight;
  const boss = STAFF_NAMES[corner.managerId] ?? 'His manager';
  if (play === 'trip') {
    if (target) await cheapShot(bout, corner, target, boss);
  } else if (play === 'pep') {
    bout.ringside.act(u.team, 'clap', 1500);
    u.sta = Math.min(u.maxSta, u.sta + MANAGER_PLAY.pepStamina);
    u.momentum = Math.min(MAX_MOMENTUM, u.momentum + MANAGER_PLAY.pepMomentum);
    bout.logText = `${boss} fires ${u.name} up!`;
    showFloatingText(bout, u.sprite.x, u.sprite.y - tall * 1.05, 'FIRED UP!', '#2ed573');
    bout.emitSnapshot();
    await say(bout, corner, banter('corner'), 1100);
  } else if (play === 'distract') {
    bout.blind = u.team;
    bout.ringside.act(u.team, 'argue', 900);
    bout.logText = `${boss} distracts the referee!`;
    bout.emitSnapshot();
    await bout.stage.refereeTo(
      corner.sprite.x + corner.dir * tall * 0.9,
      corner.sprite.y,
      REF.POINT,
      420,
      corner.dir > 0
    );
    bout.ringside.act(u.team, 'jab', 2600);
    await say(bout, corner, banter('distract'), 1000);
  } else {
    bout.knuxSpent.add(u.team);
    bout.knuckles.add(u.team);
    bout.ringside.act(u.team, 'knux', 1400);
    bout.logText = `${boss} slips ${u.name} a pair of brass knuckles!`;
    showFloatingText(bout, corner.sprite.x, corner.sprite.y - corner.visibleHeight * 1.05, 'PSST!', '#ffd447');
    bout.emitSnapshot();
    await say(bout, corner, banter('knux'), 1100);
  }
  bout.phase = back;
}

export async function brassKnuckles(bout: CornerBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  bout.knuckles.delete(attacker.team);
  const legal = isNoDqMatch(bout.match);
  const caught =
    attacker.team === 'player' ? refCatches(bout) : bout.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE;
  attacker.sta = Math.max(0, attacker.sta - MANAGER_PLAY.knuxStamina);
  const landed = await bout.performMove(attacker, target, getMove('Haymaker'), {
    name: 'Brass Knuckles',
    power: MANAGER_PLAY.knuxPower,
    free: true,
  });
  if (landed) target.sta = Math.max(0, target.sta - KNUX_STAMINA_DAMAGE);
  if (caught) return disqualify(bout, attacker);
  if (attacker.team === 'player' && !legal) {
    bout.cheatedInMatch = true;
    gameState.recordCheatSuccess();
  }
  bout.finishTurn(attacker);
}
