import { matchFiles, matchSpec } from '../../data/moveFile/catalogue';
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
type Choice = 'leave' | 'celebrate' | 'stomp';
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
  refused?: string;
  celebrate: () => Promise<void>;
};
const offers = new WeakMap<object, Offer>();

function current(offer: Offer): boolean {
  return offer.data === gameState.data && matchStillCurrent(offer.bout, offer.match, offer.token);
}

function stompMove() {
  const file = matchFiles.get('stomp');
  return file?.status === 'ready' ? matchSpec(file) : undefined;
}

/** First implementation deliberately uses only an already-authored, actual
 * grounded strike. Outside matches and unsupported positions never get a
 * staged attack that would drag or reconstruct the defeated receiver. */
export function postBellStompReason(hero: CombatUnit, loser: CombatUnit): string | undefined {
  const move = stompMove();
  if (!move) return 'No ready Stomp animation';
  if (!hero.spatialContinuity || !loser.spatialContinuity || !hero.sprite || !loser.sprite)
    return 'No native pair available';
  if (hero.ko || hero.stance !== 'up' || !loser.ko || loser.stance !== 'down')
    return 'He must be grounded and you standing';
  if (hero.sta < move.rules.stamina) return `Needs ${move.rules.stamina} stamina`;
  if (hero.momentum < move.rules.momentum) return `Needs ${move.rules.momentum} momentum`;
}

function entries(offer: Offer): MenuEntry[] {
  const move = stompMove();
  const reason = offer.refused ?? postBellStompReason(offer.hero, offer.loser);
  const space =
    !reason && move
      ? offer.bout.stage.groundSpace?.({
          attacker: offer.hero,
          target: offer.loser,
          move,
          outcome: 'land',
          fitRing: true,
        })
      : undefined;
  return [
    { key: 'post_match:celebrate', label: 'Celebrate', sub: 'Salute the crowd', tone: 'hot' },
    { key: 'post_match:leave', label: 'Leave him alone', sub: 'Keep your result', tone: 'plain' },
    {
      key: 'post_match:stomp',
      label: 'Stomp after the bell',
      sub: `${move?.rules.stamina ?? 0} stamina · illegal${space === 'unknown' ? UNVERIFIED_GROUND_ROOM : ''}`,
      tone: 'dirty',
      locked: reason ?? (space === 'no-room' ? NO_GROUND_ROOM : undefined),
    },
  ];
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

/** Offer one optional action AFTER the purse and match records have already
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
    celebrate,
  };
  offers.set(bout, offer);
  bout.phase = 'post_match';
  bout.activeUnitUid = null;
  bout.logText = 'The bell has rung. Your win and purse are final. Choose one optional action.';
  bout.emitSnapshot(result);
  const move = stompMove();
  if (move && !postBellStompReason(hero, loser)) {
    const work = bout.stage.warmGroundSpace?.({ attacker: hero, target: loser, move, outcome: 'land', fitRing: true });
    void work?.then(() => {
      if (current(offer) && offer.state === 'choosing') bout.emitSnapshot(result);
    });
  }
  return true;
}

async function playStomp(offer: Offer): Promise<Moment | undefined> {
  const { bout, hero, loser } = offer;
  const move = stompMove();
  if (!move || postBellStompReason(hero, loser)) return;
  const request = { attacker: hero, target: loser, move, outcome: 'land' as const, fitRing: true };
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
        moment = recordPostBellStomp();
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
function recordPostBellStomp(): Moment {
  const heel = gameState.getMoralityInfo().heel,
    pop = gameState.data.popularity;
  gameState.recordCheatSuccess();
  return {
    kind: 'humiliation',
    title: 'POST-BELL STOMP!',
    description: 'An illegal strike after the final bell. Rule Breaker XP can reduce future purses.',
    moralityDelta: -(gameState.getMoralityInfo().heel - heel),
    popDelta: gameState.data.popularity - pop,
    ruleBreakerLevel: gameState.data.ruleBreakerLevel,
  };
}

async function select(offer: Offer, choice: Choice): Promise<void> {
  const { bout } = offer;
  if (offer.state !== 'choosing' || bout.phase !== 'post_match' || !current(offer)) return;
  const entry = entries(offer).find((e) => e.key === `post_match:${choice}`);
  if (!entry || entry.locked) return;
  offer.state = 'playing';
  bout.phase = 'ending';
  bout.logText =
    choice === 'stomp'
      ? 'Illegal post-bell attack…'
      : choice === 'celebrate'
        ? 'Celebrating the victory…'
        : 'Leaving the ring…';
  bout.emitSnapshot();
  let moment: Moment | undefined;
  if (choice === 'stomp') {
    moment = await playStomp(offer);
    if (!moment) {
      if (!current(offer)) return;
      offer.state = 'choosing';
      offer.refused = 'Not enough room for a safe native Stomp';
      bout.phase = 'post_match';
      bout.logText = 'Stomp could not be staged. No stamina or conduct cost. You can still leave.';
      bout.emitSnapshot(offer.result);
      return;
    }
  } else if (choice === 'celebrate') {
    try {
      await offer.celebrate();
      if (!current(offer)) return;
      moment = applyVictorySalute(gameState);
    } catch (error) {
      console.error('Victory celebration unavailable:', error);
    }
  }
  if (!current(offer)) return;
  // Flush the already applied conduct before exposing the final result.
  // This does not settle another match or record another action.
  if (moment) await gameState.saveNow();
  if (!current(offer)) return;
  offer.state = 'done';
  offer.result = { ...offer.result, postMatchMoment: moment };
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
  if (offer && (choice === 'leave' || choice === 'celebrate' || choice === 'stomp')) void select(offer, choice);
  return true;
}
