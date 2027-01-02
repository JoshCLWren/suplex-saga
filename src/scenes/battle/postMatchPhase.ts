import { matchFiles, matchSpec, resultOf } from '../../data/moveFile/catalogue';
import { whyNot } from '../../systems/moveRules';
import { moverOf, victimForMove } from './unitRules';
import type { MoveSpec } from '../../data/moves';
import { isNoDqMatch } from '../../systems/matchRules';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { applyVictorySalute } from '../../systems/state/postMatch';
import type { BattleScene } from '../BattleScene';
import type { BattleUISnapshot, CombatUnit, MenuEntry } from './types';
import { matchStillCurrent } from './bell';
import { NO_GROUND_ROOM, UNVERIFIED_GROUND_ROOM } from './groundedSpaceLabels';
import { showFloatingText } from './effects';
import type { EffectsBout } from './effects';

type Result = NonNullable<BattleUISnapshot['result']>;
type Moment = NonNullable<Result['postMatchMoment']>;
const POST_BELL_MOVES = ['stomp', 'elbow_drop', 'leg_drop'] as const;
type Attack = (typeof POST_BELL_MOVES)[number];
type Choice = 'leave' | 'celebrate' | Attack;
type PhaseBout = Pick<
  BattleScene,
  | 'match'
  | 'matchToken'
  | 'phase'
  | 'scene'
  | 'players'
  | 'rivals'
  | 'lastFall'
  | 'stage'
  | 'outside'
  | 'hasRopes'
  | 'logText'
  | 'emitSnapshot'
  | 'activeUnitUid'
> &
  EffectsBout;
type Offer = {
  bout: PhaseBout;
  match: PhaseBout['match'];
  token: object;
  data: typeof gameState.data;
  hero: CombatUnit;
  loser: CombatUnit;
  result: Result;
  finalLog: string;
  state: 'choosing' | 'playing' | 'done';
  refused: Set<Attack>;
  celebrate: () => Promise<void>;
};
const offers = new WeakMap<object, Offer>();

function current(offer: Offer): boolean {
  return offer.data === gameState.data && matchStillCurrent(offer.bout, offer.match, offer.token);
}

function attackMove(id: Attack): MoveSpec | undefined {
  const file = matchFiles.get(id);
  const hit = file && resultOf(file, 'land');
  return file?.status === 'ready' &&
    file.category === 'ground' &&
    file.rules.stamina > 0 &&
    hit?.attackerEnds === 'standing' &&
    hit.defenderEnds === 'down' &&
    !hit.heldPose
    ? matchSpec(file)
    : undefined;
}

/** Only the actual grounded receiver and standing winner, and their current
 * tank/momentum, matter after the settled match. No turn refill or stale turn
 * allowance applies to this distinct phase. */
function attackReason(hero: CombatUnit, loser: CombatUnit, move: MoveSpec): string | undefined {
  if (!hero.spatialContinuity || !loser.spatialContinuity || !hero.sprite || !loser.sprite)
    return 'No native pair available';
  if (hero.ko || hero.stance !== 'up' || !loser.ko || loser.stance !== 'down')
    return 'He must be grounded and you standing';
  return whyNot(move, moverOf(hero), victimForMove(move, hero, loser), true) ?? undefined;
}

function attackRequest(offer: Offer, move: MoveSpec) {
  return { attacker: offer.hero, target: offer.loser, move, outcome: 'land' as const, fitRing: true };
}

function entries(offer: Offer): MenuEntry[] {
  return [
    { key: 'post_match:celebrate', label: 'Celebrate', sub: 'Salute and leave', tone: 'hot' },
    { key: 'post_match:leave', label: 'Leave him alone', sub: 'Keep your result', tone: 'plain' },
    ...POST_BELL_MOVES.flatMap((id): MenuEntry[] => {
      const move = attackMove(id);
      if (!move) return [];
      const reason = offer.refused.has(id)
        ? 'Not enough room for a safe native attack'
        : attackReason(offer.hero, offer.loser, move);
      const space = !reason ? offer.bout.stage.groundSpace?.(attackRequest(offer, move)) : undefined;
      return [
        {
          key: 'post_match:' + id,
          label: move.name,
          sub: `${move.rules.stamina} STA${move.rules.momentum ? ' + ' + move.rules.momentum + ' MOM' : ''}${space === 'unknown' ? UNVERIFIED_GROUND_ROOM : ''}`,
          tone: 'dirty',
          locked: reason ?? (space === 'no-room' ? NO_GROUND_ROOM : undefined),
        },
      ];
    }),
  ];
}

function warmAttacks(offer: Offer): void {
  for (const id of POST_BELL_MOVES) {
    const move = attackMove(id);
    if (!move || attackReason(offer.hero, offer.loser, move)) continue;
    const work = offer.bout.stage.warmGroundSpace?.(attackRequest(offer, move));
    void work?.then(() => {
      if (current(offer) && offer.state === 'choosing') offer.bout.emitSnapshot(offer.result);
    });
  }
}

export function postMatchMenu(bout: object): MenuEntry[] | undefined {
  const offer = offers.get(bout);
  return offer?.state === 'choosing' && offer.bout.phase === 'post_match' && current(offer)
    ? entries(offer)
    : undefined;
}

export function postMatchResult(bout: object): Result | undefined {
  const offer = offers.get(bout);
  return offer && current(offer) && (offer.bout.phase === 'post_match' || offer.bout.phase === 'victory')
    ? offer.result
    : undefined;
}

/** Offer optional paid actions AFTER the purse and match records have already
 * settled. The token guards against replays, duplicate taps and a new booking. */
export function openPostMatchPhase(
  bout: PhaseBout,
  result: Result,
  finalLog: string,
  celebrate: () => Promise<void>
): boolean {
  if (
    !result.victory ||
    bout.match.practice ||
    !gameState.data.gym ||
    bout.players.length !== 1 ||
    bout.rivals.length !== 1 ||
    bout.match.format !== '1v1' ||
    bout.match.isGauntlet ||
    isNoDqMatch(bout.match) ||
    bout.outside.size ||
    !bout.hasRopes() ||
    result.isDQ ||
    offers.get(bout)?.token === bout.matchToken
  )
    return false;
  const hero = bout.lastFall?.winner ?? bout.players[0];
  const loser = bout.lastFall?.loser ?? bout.rivals[0];
  if (
    hero.team !== 'player' ||
    loser.team !== 'rival' ||
    !hero.spatialContinuity ||
    !loser.spatialContinuity ||
    !hero.sprite ||
    !loser.sprite
  )
    return false;
  const offer: Offer = {
    bout,
    match: bout.match,
    token: bout.matchToken,
    data: gameState.data,
    hero,
    loser,
    result,
    finalLog,
    state: 'choosing',
    refused: new Set(),
    celebrate,
  };
  offers.set(bout, offer);
  bout.phase = 'post_match';
  bout.activeUnitUid = null;
  bout.logText = 'Final bell. Leave or use your remaining stamina.';
  bout.emitSnapshot(result);
  warmAttacks(offer);
  return true;
}

async function playAttack(offer: Offer, id: Attack): Promise<Moment | undefined> {
  const { bout, hero, loser } = offer;
  const move = attackMove(id);
  if (!move || attackReason(hero, loser, move)) return;
  const request = attackRequest(offer, move);
  let moment: Moment | undefined;
  try {
    if (!(await bout.stage.prepare(request)) || !current(offer)) return;
    await bout.stage.play({
      ...request,
      impactDamage: 0,
      onImpact: (_kind, _first, x, y) => {
        if (moment || !current(offer)) return;
        // Pay exactly the actual visible strike, not a refused approach or
        // the release tail. A reload after contact cannot dodge conduct.
        hero.sta = Math.max(0, hero.sta - move.rules.stamina);
        hero.momentum = Math.max(0, hero.momentum - move.rules.momentum);
        moment = recordPostBellAttack(move.name);
        sound.playSfx('sfx_hit');
        showFloatingText(bout, x, y - 20, 'POST-BELL!', '#ff4757');
      },
    });
  } catch (error) {
    console.error('Post-bell native animation unavailable:', error);
  }
  return moment;
}

/** An illegal action after the decision is final is conduct, not another
 * count/fall. Reuse existing Rule Breaker XP/popularity/future-purse policy. */
function recordPostBellAttack(name: string): Moment {
  const heel = gameState.getMoralityInfo().heel,
    pop = gameState.data.popularity;
  gameState.recordCheatSuccess();
  return {
    kind: 'humiliation',
    title: 'POST-BELL ' + name.toUpperCase() + '!',
    description: 'An illegal attack after the final bell. Rule Breaker XP can reduce future purses.',
    postBellAttacks: 1,
    heelDelta: gameState.getMoralityInfo().heel - heel,
    faceDelta: 0,
    moralityDelta: -(gameState.getMoralityInfo().heel - heel),
    popDelta: gameState.data.popularity - pop,
    ruleBreakerLevel: gameState.data.ruleBreakerLevel,
  };
}

/** The result stores cumulative actual conduct, not just the last action. */
function addMoment(result: Result, moment: Moment): Result {
  const previous = result.postMatchMoment;
  if (!previous) return { ...result, postMatchMoment: moment };
  const attacks = (previous.postBellAttacks ?? 0) + (moment.postBellAttacks ?? 0);
  return {
    ...result,
    postMatchMoment: {
      ...moment,
      kind: attacks ? 'humiliation' : moment.kind,
      title: attacks ? `POST-BELL ATTACKS (${attacks})` : moment.title,
      description: attacks
        ? 'Illegal attacks after the final bell. Rule Breaker XP can reduce future purses.'
        : moment.description,
      postBellAttacks: attacks,
      heelDelta: (previous.heelDelta ?? 0) + (moment.heelDelta ?? 0),
      faceDelta:
        (previous.faceDelta ?? 0) + (moment.faceDelta ?? (moment.kind === 'celebration' ? moment.moralityDelta : 0)),
      moralityDelta: previous.moralityDelta + moment.moralityDelta,
      popDelta: previous.popDelta + moment.popDelta,
      ruleBreakerLevel: moment.ruleBreakerLevel ?? previous.ruleBreakerLevel,
    },
  };
}

async function select(offer: Offer, choice: Choice): Promise<void> {
  const { bout } = offer;
  if (offer.state !== 'choosing' || bout.phase !== 'post_match' || !current(offer)) return;
  const entry = entries(offer).find((e) => e.key === `post_match:${choice}`);
  if (!entry || entry.locked) return;
  offer.state = 'playing';
  bout.phase = 'ending';
  const isAttack = choice !== 'leave' && choice !== 'celebrate';
  bout.logText = isAttack
    ? 'Illegal post-bell attack…'
    : choice === 'celebrate'
      ? 'Celebrating the victory…'
      : 'Leaving the ring…';
  bout.emitSnapshot();
  let moment: Moment | undefined;
  if (isAttack) {
    moment = await playAttack(offer, choice);
    if (!current(offer)) return;
    if (!moment) {
      offer.refused.add(choice);
      bout.logText = 'Attack could not be staged. No stamina or conduct cost. You can still leave.';
    } else {
      offer.result = addMoment(offer.result, moment);
      offer.refused.clear();
      bout.logText = `${attackMove(choice)?.name ?? 'Attack'} landed after the bell. Leave or continue.`;
      await gameState.saveNow();
      if (!current(offer)) return;
    }
    offer.state = 'choosing';
    bout.phase = 'post_match';
    bout.emitSnapshot(offer.result);
    warmAttacks(offer);
    return;
  }
  if (choice === 'celebrate') {
    try {
      await offer.celebrate();
      if (!current(offer)) return;
      moment = applyVictorySalute(gameState);
    } catch (error) {
      console.error('Victory celebration unavailable:', error);
    }
  }
  if (!current(offer)) return;
  if (moment) {
    offer.result = addMoment(offer.result, moment);
    await gameState.saveNow();
  }
  if (!current(offer)) return;
  offer.state = 'done';
  bout.phase = 'victory';
  bout.logText = offer.finalLog;
  bout.emitSnapshot(offer.result);
}

/** Dispatch is deliberately before the regular turn-menu target checks; the
 * result's loser is no longer a legal active match target. */
export function handlePostMatchChoice(bout: object, key: string): boolean {
  if (!key.startsWith('post_match:')) return false;
  const offer = offers.get(bout);
  const choice = key.slice('post_match:'.length);
  if (offer && (choice === 'leave' || choice === 'celebrate' || POST_BELL_MOVES.some((id) => id === choice)))
    void select(offer, choice as Choice);
  return true;
}
