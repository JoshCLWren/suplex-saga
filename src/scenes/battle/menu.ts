// Everything a man can do this turn, and why he cannot do the rest.
import { availableStamina } from './turnStamina';
import { careerCircleOptions, facingMoveOrder } from './circleOptions';
import { practiceMenu } from './practiceMenu';
import { groundMoveSpace, groundPinSpace, NO_GROUND_ROOM, UNVERIFIED_GROUND_ROOM } from './groundedSpace';
import { dragPlan } from './groundedDrag';
import { reboundPlan } from './ropeRebound';
import { cornerDefensePlan } from './cornerDefense';
import { reboundBonus, reboundPrice, REBOUND } from './reboundRules';
import { canDiveOffApron } from './apronDive';
import { canShoulderIn } from './apronShoulder';
import { HOLD_COST, holdSwitchReason } from '../../systems/holds';
import { isNoDqMatch, isBrawl } from '../../systems/matchRules';
import { countLimit } from '../../systems/ringside';
import { CLIMB_POST_STAMINA, postAction, REST_STAMINA, TAUNT_MOMENTUM } from '../../systems/moveRules';
import { playableSpecial } from './playableSpecial';
import { findMove } from '../../data/moves';
import { WEAPON_CATALOG } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { FOOD_STAMINA } from '../../systems/food';
import type { CombatUnit, MenuEntry } from './types';
import {
  CLIMB_STAMINA,
  PIN_STAMINA,
  THROW_STAMINA,
  DOUBLE_TEAM_STAMINA,
  AREA_STAMINA,
  TEAM_MOMENTUM,
  CAGE,
  THROW_OUT_STAMINA,
  GET_IN_STAMINA,
  HOT_MOVE_MOMENTUM,
  APRON_DIVE,
  APRON_SHOULDER,
} from './tuning';
import {
  canGoOutside,
  getBestUnlockedTeamMoveForUnit,
  needs,
  partnersOf,
  restIsPointless,
  whyNotKnux,
  whyNotMove,
  whyNotTaunt,
} from './boutRules';
import { exchangeBeforeTurn, knownMoves, moverOf, victimOf } from './unitRules';
import { canGrabChair } from './ringsideChair';
import { canReachUnder, underOptions } from './underTheRing';
import type { BoutRulesBout } from './boutRules';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type MenuBout = Pick<
  BattleScene,
  | 'activeUnitUid'
  | 'blind'
  | 'canFleeMatch'
  | 'getUnit'
  | 'matchToken'
  | 'hold'
  | 'isWeaponLegalInMatch'
  | 'knuckles'
  | 'phase'
  | 'turnQueue'
  | 'stage'
> &
  BoutRulesBout;

/** The man whose turn it is, the man he is aimed at, and the list being written. */
interface Turn {
  bout: MenuBout;
  u: CombatUnit;
  target: CombatUnit;
  add: (key: string, label: string, sub: string, locked?: string | null, tone?: MenuEntry['tone']) => void;
}

const price = (stamina: number, momentum = 0) =>
  momentum > 0 ? `${stamina} stamina + ${momentum} momentum` : `${stamina} stamina`;
/** Why nothing aimed at the other man can be done from the turnbuckle. */
const onTopReason = ({ u }: Turn) => (u.stance === 'top' ? 'Climb down first' : undefined);
const upTopReason = (turn: Turn) =>
  onTopReason(turn) ?? (turn.target.stance === 'top' ? 'He is on the top rope' : undefined);
const mustBeDownReason = (turn: Turn) =>
  onTopReason(turn) ?? (turn.target.stance === 'down' ? undefined : 'He must be down');

/** The man in the hold, and the man who has it on. Nothing else is on offer to either. */
function addHoldChoices({ bout, u, add }: Turn, hold: NonNullable<MenuBout['hold']>): void {
  if (u === hold.on) {
    add('escape:break', 'BREAK FREE', price(HOLD_COST.breakFree), null, 'hot');
    add('escape:reverse', 'Reverse it', price(HOLD_COST.reverse), needs(u, HOLD_COST.reverse), 'hot');
    if (bout.hasRopes()) add('escape:ropes', 'Reach for the ropes', price(HOLD_COST.ropes), null, 'hot');
    add('escape:tap', 'TAP OUT', 'Lose the fall, save your neck', null, 'dirty');
    return;
  }
  add('wrench', `WRENCH THE ${hold.name.toUpperCase()}`, price(HOLD_COST.wrench), needs(u, HOLD_COST.wrench), 'hot');
  for (const m of knownMoves(u)) {
    if (m.group === 'hold' && m.id !== hold.move.id)
      add(
        `switch:${m.id}`,
        `Switch to ${m.name}`,
        price(HOLD_COST.switch),
        holdSwitchReason(hold.move, m, u.sta) ?? needs(u, HOLD_COST.switch)
      );
  }
  add('letgo', 'Let go', 'Free');
}

function addBreathers({ u, add }: Turn): void {
  add(
    'rest',
    'Catch your breath',
    `+${REST_STAMINA} stamina, take half damage${u.turnStamina ? ' · fresh turn' : ''}`,
    restIsPointless(u)
  );
  add(
    'taunt',
    'Play to the crowd',
    `+${TAUNT_MOMENTUM} momentum, harder hit${u.turnStamina ? ' · fresh turn' : ''}`,
    whyNotTaunt(u)
  );
}

/** One man in and one out: all either can do is close the gap, or wait. */
function addApartChoices(turn: Turn): void {
  const { bout, u, add } = turn;
  if (bout.outside.has(u.uid)) {
    add('get_in', 'GET BACK IN THE RING', price(GET_IN_STAMINA), needs(u, 0), 'hot');
    if (canShoulderIn(bout, u, turn.target))
      add(
        'apron_shoulder',
        'SHOULDER HIM FROM THE APRON',
        price(APRON_SHOULDER.stamina),
        needs(u, APRON_SHOULDER.stamina),
        'hot'
      );
    add('wait_for_him', 'Wait for him out here', 'He will likely follow, take half damage', null, 'hot');
  } else {
    add('go_out', 'Go out after him', price(GET_IN_STAMINA), onTopReason(turn), 'hot');
    if (canDiveOffApron(bout, u, turn.target))
      add('apron_dive', 'DIVE OFF THE APRON', price(APRON_DIVE.stamina), needs(u, APRON_DIVE.stamina), 'hot');
  }
  addBreathers(turn);
}

/** Going at a man who is within reach. */
function addAttacks(turn: Turn): void {
  const { bout, u, target, add } = turn;
  const onTheFloor = bout.outside.has(u.uid);
  const upTop = upTopReason(turn);
  const mustBeDown = mustBeDownReason(turn);
  if (bout.match.isGauntlet)
    add('throw', 'THROW HIM OUT', price(THROW_STAMINA), upTop ?? needs(u, THROW_STAMINA), 'hot');
  // where nobody counts them out, falls count anywhere
  else if (!isBrawl(bout.match) && (!onTheFloor || countLimit(bout.match) === null)) {
    const space = groundPinSpace(bout.stage, u, target);
    add(
      'pin',
      'PIN HIM',
      price(PIN_STAMINA) + (space === 'unknown' ? UNVERIFIED_GROUND_ROOM : ''),
      mustBeDown ?? needs(u, PIN_STAMINA) ?? (space === 'no-room' ? NO_GROUND_ROOM : undefined),
      'hot'
    );
  }
  const drag = dragPlan(bout, u, target);
  if (drag) add('drag_ground', 'Drag away from ropes', price(drag.stamina), needs(u, drag.stamina), 'hot');
  if (onTheFloor) add('get_in', 'Get back in the ring', price(GET_IN_STAMINA), undefined, 'hot');
  else if (canGoOutside(bout)) {
    add(
      'out_throw',
      'Throw him out of the ring',
      price(THROW_OUT_STAMINA),
      upTop ?? needs(u, THROW_OUT_STAMINA),
      'hot'
    );
  }
  const route =
    u.spatialContinuity && bout.hasRopes() && !bout.match.isSteelCage && reboundPlan(u, target, bout.stage.ring);
  if (route)
    add(
      'rope_run',
      'Run the ropes',
      `${route.stamina} stamina · +${REBOUND.momentum} next attack`,
      needs(u, route.stamina),
      'hot'
    );
  for (const m of facingMoveOrder(knownMoves(u), (move) =>
    Boolean(u.turnStamina && !whyNotMove(bout, u, target, move))
  )) {
    add(
      `move:${m.id}`,
      m.name,
      price(m.rules.stamina, reboundPrice(u, m.rules.momentum)) +
        (u.turnStamina && m.rules.stamina === 0 ? ' · ends turn' : '') +
        (reboundBonus(u) && m.rules.momentum ? ' · rebound' : '') +
        (groundMoveSpace(bout.stage, u, target, m) === 'unknown' ? UNVERIFIED_GROUND_ROOM : ''),
      whyNotMove(bout, u, target, m),
      m.rules.momentum >= HOT_MOVE_MOMENTUM ? 'hot' : 'plain'
    );
  }
  const team = getBestUnlockedTeamMoveForUnit(bout, u);
  if (team) {
    add(
      'team',
      team.move.name,
      `${price(team.move.staminaCost, TEAM_MOMENTUM)} with ${team.partnerName}`,
      upTop ?? needs(u, team.move.staminaCost, TEAM_MOMENTUM),
      'team'
    );
  }
  for (const p of partnersOf(bout, u)) {
    add(
      `double:${p.uid}`,
      `Double team with ${p.name}`,
      price(DOUBLE_TEAM_STAMINA),
      upTop ?? needs(u, DOUBLE_TEAM_STAMINA),
      'team'
    );
  }
  if (bout.match.isSteelCage) {
    for (const kind of ['cage_slam', 'cage_dive'] as const) {
      const c = CAGE[kind];
      const wrong =
        c.foe === 'down' ? mustBeDown : (upTop ?? (target.stance === 'down' ? 'He must be standing' : undefined));
      add(
        kind,
        c.name,
        `${price(c.stamina, c.momentum)}, hurts you too`,
        wrong ?? needs(u, c.stamina, c.momentum),
        'hot'
      );
    }
  }
  if (bout.match.areaMatchType === 'supermarket_brawl') {
    add('food', 'Throw food off the shelf', price(FOOD_STAMINA), upTop ?? needs(u, FOOD_STAMINA), 'hot');
  }
  if (bout.match.areaMatchType && bout.match.areaMatchType !== 'supermarket_brawl')
    add('area', 'Use the surroundings', price(AREA_STAMINA), upTop ?? needs(u, AREA_STAMINA), 'hot');
  const legal = bout.isWeaponLegalInMatch();
  const swing = playableSpecial('Folding Chair');
  if (swing && canGrabChair(bout, u)) {
    add(
      'chair',
      'Grab a ringside chair',
      `${price(swing.rules.stamina)}${legal ? '' : ', the ref may see'}`,
      whyNotMove(bout, u, target, swing),
      legal ? 'plain' : 'dirty'
    );
  }
  if (canReachUnder(bout, u)) {
    const costs = underOptions(bout, u, target).map(({ move }) => move.rules.stamina);
    if (costs.length)
      add(
        'under_ring',
        'Reach under the ring',
        `Up to ${price(Math.max(...costs))}${legal ? '' : ', the ref may see'}`,
        undefined,
        legal ? 'plain' : 'dirty'
      );
  }
  for (const w of gameState.data.weapons) {
    const def = WEAPON_CATALOG[w.weaponId];
    if (!def || w.durability <= 0) continue;
    const m = playableSpecial(def.name);
    if (!m) continue;
    add(
      `weapon:${w.uid}`,
      `Hit him: ${def.name}`,
      `${price(m.rules.stamina)}${legal ? '' : ', illegal'}`,
      whyNotMove(bout, u, target, m),
      legal ? 'plain' : 'dirty'
    );
  }
  const low = playableSpecial('Low Blow');
  if (low)
    add(
      'cheat_strike',
      'Low blow',
      legal ? 'No rules here' : 'Illegal: the ref may see',
      whyNotMove(bout, u, target, low),
      'dirty'
    );
  if (!bout.match.isGauntlet && !onTheFloor) {
    add(
      'cheat_pin',
      'Pin with feet on the ropes',
      'Illegal: the ref may see',
      bout.hasRopes() ? (mustBeDown ?? needs(u, PIN_STAMINA)) : 'No ropes here',
      'dirty'
    );
  }
}

/** Ropes, cage and catching his breath: what he can do about where he is. */
function addPositionChoices(turn: Turn): void {
  const { bout, u, target, add } = turn;
  const defense =
    target.stance === 'top' &&
    u.spatialContinuity &&
    bout.hasRopes() &&
    !bout.match.isSteelCage &&
    cornerDefensePlan(u, target, bout.stage.ring);
  if (defense)
    add(
      'corner_defend',
      defense.stamina ? 'Back away & brace' : 'Brace for the dive',
      (defense.stamina ? price(defense.stamina) : 'Free') + ' · take half damage',
      needs(u, defense.stamina),
      'hot'
    );
  if (bout.hasRopes() && !u.climbing) {
    const post = postAction(knownMoves(u), moverOf(u), victimOf(target), exchangeBeforeTurn(bout.turnQueue, u));
    if (post.key === 'down') add('down', 'Climb back down', 'Free');
    else
      add(
        'post',
        'Climb the turnbuckle',
        `${price(CLIMB_POST_STAMINA)}, then dive`,
        post.locked ?? needs(u, CLIMB_POST_STAMINA)
      );
  }
  if (bout.match.isSteelCage) {
    add(
      'cage',
      u.climbing ? 'GO OVER THE TOP' : 'Climb the cage',
      price(CLIMB_STAMINA),
      onTopReason(turn) ?? needs(u, CLIMB_STAMINA),
      'hot'
    );
  }
  addBreathers(turn);
}

export function getMenu(bout: MenuBout, targetUid: string): MenuEntry[] {
  const u = bout.getUnit(bout.activeUnitUid);
  const target = bout.getUnit(targetUid);
  if (!u || !target || bout.phase !== 'player_menu') return [];
  if (bout.match?.practice) return practiceMenu(bout, u, target);
  const list: MenuEntry[] = [];
  const add: Turn['add'] = (key, label, sub, locked, tone = 'plain') =>
    list.push({ key, label, sub, locked: locked ?? undefined, tone });
  const turn: Turn = { bout, u, target, add };

  const hold = bout.hold;
  if (hold && (u === hold.on || u === hold.by)) {
    addHoldChoices(turn, hold);
    return list;
  }
  if (hold && u.team === hold.on.team) add('breakup', 'BREAK UP THE HOLD', `Save ${hold.on.name}`, null, 'team');
  if (bout.outside.has(u.uid) !== bout.outside.has(target.uid)) {
    addApartChoices(turn);
    if (u.turnStamina) add('end_turn', 'End turn', `Leave ${availableStamina(u)} stamina unused`);
    return list;
  }
  for (const e of careerCircleOptions(bout, u, target)) add(e.key, e.label, e.sub, null, e.tone);
  if (target.climbing) add('pull', 'DRAG HIM DOWN', 'Off the cage', onTopReason(turn), 'hot');
  else addAttacks(turn);
  addPositionChoices(turn);
  if (u.turnStamina) add('end_turn', 'End turn', `Leave ${availableStamina(u)} stamina unused`);
  // a man up top: the counter goes where he will see it
  const defense = list.findIndex((e) => e.key === 'corner_defend');
  if (defense >= 0) list.unshift(...list.splice(defense, 1));
  const counter = list.findIndex((e) => e.key === 'move:shove_him_off');
  if (target.stance === 'top' && counter >= 0) {
    list[counter] = {
      ...list[counter],
      sub: `${list[counter].sub}, he loses a turn`,
      tone: 'hot',
    };
    list.unshift(...list.splice(counter, 1));
  }
  if (bout.knuckles.has(u.team)) {
    add(
      'knux',
      'Brass knuckles',
      bout.blind === u.team
        ? 'The ref is not looking!'
        : isNoDqMatch(bout.match)
          ? 'No rules here'
          : 'Illegal: the ref may see',
      whyNotKnux(bout, u, target),
      'dirty'
    );
    list.unshift(list.pop()!); // just handed to him: it goes where he will see it
  }
  if (bout.canFleeMatch()) add('flee', 'Run away', 'Ends the fight');
  // Stay on the list with a reason: the pin, his own moves, and anything only short of stamina or momentum.
  // The rest would bury them, so it waits until the situation calls for it.
  const own = new Set(u.moves.map((m) => `move:${findMove(m.name)?.id}`));
  const worthShowing = (e: MenuEntry) =>
    own.has(e.key) ||
    e.locked === NO_GROUND_ROOM ||
    e.key === 'pin' ||
    e.key === 'throw' ||
    e.tone === 'team' ||
    /^Needs \d/.test(e.locked ?? '');
  return [...list.filter((e) => !e.locked), ...list.filter((e) => e.locked && worthShowing(e))];
}
