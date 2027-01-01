/** A move file. See docs/move-file.md, which explains it to whoever writes one. */
import { bodyPlace, direction, man, ringPlace, role } from './body';
import { type Infer, list, nullable, number, object, oneOf, optional, text, union } from './schema';

export const OUTCOMES = ['hit', 'miss', 'blocked'] as const;
export const SIZES = ['small', 'medium', 'huge'] as const;
export const IMPACT_SOUNDS = ['hit', 'slam', 'rope', 'whoosh'] as const;
export const STANCES = ['standing', 'turned_away', 'down', 'on_top_rope'] as const;
export const CATEGORIES = [
  'strike',
  'grapple',
  'behind',
  'ground',
  'hold',
  'running',
  'diving',
  'toprope',
  'weapon',
] as const;

const id = (description: string) => text(description, '^[a-z][a-z0-9_]*$');
const size = (description: string) => oneOf(description, SIZES);
const outcome = oneOf('How the move turned out.', OUTCOMES);

export const poseFields = {
  id: id('A short name for the moment, such as lift, apex or impact.'),
  seconds: number('Time from the start of the move.', { min: 0, max: 30 }),
  ease: oneOf('How the men travel here from the pose before.', ['smooth', 'steady', 'speed_up', 'slow_down', 'snap']),
  attacker: man,
  defender: man,
};
export const pose = object('A key pose. The game moves smoothly from each to the next.', poseFields);

const prop = object('A weapon or object in use.', {
  id: id('Name of this use, unique in the result.'),
  item: id('Which item, such as chair.'),
  who: role,
  hand: oneOf('Which hand holds it.', ['left', 'right', 'both']),
  fromPose: id('Appears at this pose.'),
  toPose: id('Gone after this pose.'),
  angles: list(
    'How the item is held, at chosen poses between fromPose and toPose. It swings smoothly between them.',
    object('The item at one pose.', {
      id: id('The pose.'),
      points: direction,
    })
  ),
});

const contact = object('Two things that must stay touching from one pose to another.', {
  id: id('Name, such as scoop, pin_shoulders or plant_left.'),
  hold: oneOf('grip: fingers hold on. press: surfaces touch. support: it carries his weight.', [
    'grip',
    'press',
    'support',
  ]),
  who: role,
  part: bodyPlace.part,
  against: union('What that part touches.', [
    object('Part of either man.', bodyPlace),
    object('Part of the ring.', ringPlace),
    object('The mat.', { kind: oneOf('The mat.', ['mat']) }),
  ]),
  fromPose: id('Touching from this pose.'),
  toPose: id('Let go after this pose.'),
});

const ends = oneOf(
  'His position when it is over: standing, turned_away (his back to the other man), down (on the mat, also when ' +
    'covering or pinning him) or on_top_rope (still up on the turnbuckle).',
  STANCES
);

const headTrack = union('Independent scalar head articulation, evaluated at absolute outcome seconds.', [
  object('Nod channel in degrees.', {
    kind: oneOf('Channel.', ['head_nod']),
    id: id('Unique track name.'),
    who: role,
    keys: list(
      'Full outcome timeline; at least two ordered keys.',
      object('One scalar sample.', {
        seconds: poseFields.seconds,
        ease: poseFields.ease,
        value: number('Positive chin down; negative up.', { min: -75, max: 75 }),
      })
    ),
  }),
  object('Turn channel in degrees.', {
    kind: oneOf('Channel.', ['head_turn']),
    id: id('Unique track name.'),
    who: role,
    keys: list(
      'Full outcome timeline; at least two ordered keys.',
      object('One scalar sample.', {
        seconds: poseFields.seconds,
        ease: poseFields.ease,
        value: number('Positive toward his right; negative left.', { min: -80, max: 80 }),
      })
    ),
  }),
]);
export const resultFields = {
  id: outcome,
  impact: nullable(
    object('The moment the blow connects or the man hits the mat. Damage happens here on a hit only.', {
      pose: id('The pose.'),
      sound: oneOf('What is heard.', IMPACT_SOUNDS),
    })
  ),
  attackerEnds: ends,
  defenderEnds: ends,
  poses: list('The key poses, in time order, starting at 0 seconds.', pose),
  headTracks: optional(list('Explicit actor head channels with clocks independent from body posing.', headTrack)),
  heldPose: nullable(
    id(
      'For a hold or pin that stays on: play up to this pose and stay on it until the match says he escapes or gives ' +
        'up. The poses after it are the release. null: play straight through.'
    )
  ),
  heldLoopFrom: optional(
    id(
      'For a locked submission hit only: during a strain action, play backward from heldPose to this already-locked pose and forward again. Choose a pose after impact and before heldPose. Omit for a static hold.'
    )
  ),
  contacts: list('Holds, supports and touches, on top of the hand and foot targets.', contact),
  props: list('Weapons and objects. Usually empty.', prop),
};
export const result = object('What plays for one outcome.', resultFields);

const sizeOverride = object("Replaces one man's part of one pose for one pairing of sizes.", {
  result: outcome,
  pose: id('The pose it changes.'),
  who: role,
  attackerSize: size('Used when the attacker is this size.'),
  defenderSize: size('Used when the defender is this size.'),
  man,
});

export const rules = object('When the move is allowed and what it does.', {
  stamina: number('Stamina it uses up.', { min: 0, max: 100 }),
  momentum: number('Momentum it uses up.', { min: 0, max: 100 }),
  foe: list(
    'The defender must be in one of these positions before the move.',
    oneOf(
      'standing: on his feet. turned_away: on his feet, attacker behind him. down: on the mat, either way up. ' +
        'on_top_rope: sitting on the turnbuckle.',
      STANCES
    )
  ),
  foeHealthMax: number("The defender's health must be at or below this percentage. 100: any.", { min: 0, max: 100 }),
  myStaminaMin: number("The attacker's stamina must be at least this percentage. Checked, not spent.", {
    min: 0,
    max: 100,
  }),
  power: number('Damage multiplier.', { min: 0, max: 10 }),
});

export const moveFields = {
  format: oneOf('Version of this file format.', ['1']),
  id: id('Unique, and the same as the file name.'),
  name: text('What the player sees.'),
  category: oneOf(
    'Menu group, and where the attacker starts. diving: he has already climbed the turnbuckle. Every other group: ' +
      'he starts on the mat. toprope: the defender sits on the turnbuckle and he goes up to him.',
    CATEGORIES
  ),
  status: oneOf('draft: hidden from matches. ready: offered in matches.', ['draft', 'ready']),
  rules,
  results: list('One entry per outcome. A ready move has hit, miss and blocked. A draft may have none.', result),
  sizeOverrides: list('Changes for particular size pairings. Usually empty.', sizeOverride),
};
export const move = object('One wrestling move.', moveFields);

export type Move = Infer<typeof move>;
export type Result = Infer<typeof result>;
export type Pose = Infer<typeof pose>;
