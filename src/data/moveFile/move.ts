/** A move file. See docs/move-file.md, which explains it to whoever writes one. */
import { man, role } from './body';
import { type Infer, list, number, object, oneOf, text } from './schema';

export const OUTCOMES = ['hit', 'miss', 'blocked'] as const;
export const SIZES = ['small', 'medium', 'huge'] as const;
export const STANCES = ['up', 'back', 'down', 'top'] as const;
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

export const pose = object('A key pose. The game moves smoothly from each to the next.', {
  id: id('A short name for the moment, such as lift, apex or impact.'),
  seconds: number('Time from the start of the move.', { min: 0, max: 30 }),
  ease: oneOf('How the men travel here from the pose before.', ['smooth', 'steady', 'speed_up', 'slow_down', 'snap']),
  attacker: man,
  defender: man,
});

const prop = object('A weapon or object in use.', {
  id: id('Name of this use.'),
  item: id('Which item, such as chair.'),
  who: role,
  hand: oneOf('Which hand holds it.', ['left', 'right', 'both']),
  fromPose: id('Appears at this pose.'),
  toPose: id('Gone after this pose.'),
});

export const result = object('What plays for one outcome.', {
  id: outcome,
  impactPose: id('The pose where the blow connects or the man hits the mat. Damage and sound happen here.'),
  poses: list('The key poses, in time order, starting at 0 seconds.', pose),
  props: list('Weapons and objects. Usually empty.', prop),
});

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
  foe: list('The defender must be in one of these positions.', oneOf('A position.', STANCES)),
  foeHealthMax: number("The defender's health must be at or below this percentage. 100: any.", { min: 0, max: 100 }),
  myStaminaMin: number("The attacker's stamina must be at least this percentage. Checked, not spent.", {
    min: 0,
    max: 100,
  }),
  power: number('Damage multiplier.', { min: 0, max: 10 }),
  leaves: oneOf('Where it leaves the defender.', STANCES),
});

export const move = object('One wrestling move.', {
  format: oneOf('Version of this file format.', ['1']),
  id: id('Unique, and the same as the file name.'),
  name: text('What the player sees.'),
  category: oneOf('Menu group.', CATEGORIES),
  status: oneOf('draft: hidden from matches. ready: offered in matches.', ['draft', 'ready']),
  rules,
  results: list('One entry per outcome. A ready move has hit, miss and blocked. A draft may have none.', result),
  sizeOverrides: list('Changes for particular size pairings. Usually empty.', sizeOverride),
});

export type Move = Infer<typeof move>;
export type Result = Infer<typeof result>;
export type Pose = Infer<typeof pose>;
