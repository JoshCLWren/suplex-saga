/** One man in one pose. Each object here is a row, or columns of a row, in a future database. */
import { type Infer, nullable, number, object, oneOf, union } from './schema';

export const ROLES = ['attacker', 'defender'] as const;
export const role = oneOf('Which man: the one doing the move or the one taking it.', ROLES);

export const BODY_POINTS = [
  'head',
  'neck',
  'chest',
  'upper_back',
  'belly',
  'lower_back',
  'hips',
  'left_shoulder',
  'left_upper_arm',
  'left_elbow',
  'left_forearm',
  'left_wrist',
  'right_shoulder',
  'right_upper_arm',
  'right_elbow',
  'right_forearm',
  'right_wrist',
  'left_thigh',
  'left_knee',
  'left_shin',
  'left_ankle',
  'right_thigh',
  'right_knee',
  'right_shin',
  'right_ankle',
] as const;

const metres = (description: string) => number(description, { min: -8, max: 8 });
const degrees = (description: string) => number(description, { min: -1080, max: 1080 });

const spot = {
  forward: metres('Metres towards where the defender stood at the start. Negative is back towards the attacker.'),
  up: metres('Metres above the mat.'),
  right: metres("Metres to the attacker's right at the start. Negative is left."),
};
export const point = object('A place in the ring.', spot);

export const target = union('What a hand or foot goes to.', [
  object('Hanging or standing naturally under the body.', {
    kind: oneOf('Natural position.', ['relaxed']),
  }),
  object('A fixed place in the ring. A foot with up 0 stands on the mat.', {
    kind: oneOf('A place.', ['space']),
    ...spot,
  }),
  object('Holding or touching part of a man. It follows him, whatever his size.', {
    kind: oneOf('A body part.', ['body']),
    who: role,
    part: oneOf('The part held.', BODY_POINTS),
  }),
  object('Holding or standing on the ring.', {
    kind: oneOf('Part of the ring.', ['ring']),
    part: oneOf('Which part.', ['near_rope', 'far_rope', 'left_rope', 'right_rope', 'corner_post', 'top_turnbuckle']),
  }),
]);

const hand = object('A hand.', {
  shape: oneOf('How the fingers are.', ['open', 'fist', 'grip']),
  target,
  elbow: nullable(
    object('Which way the elbow points, as a direction from the hand-to-shoulder line. null: natural.', spot)
  ),
});
const foot = object('A foot.', {
  target,
  knee: nullable(object('Which way the knee points, as a direction. null: forwards, the natural way.', spot)),
});

export const man = object('One man in one pose. Every field is always stated.', {
  hips: point,
  facing: degrees('Which way his front points, turning about the vertical. 0: forward. 180: back. 90: right.'),
  pitch: degrees(
    'Tip of the whole body, head towards his own front. 0 upright, 90 face down, 180 upside down, 270 flat on his back.'
  ),
  roll: degrees('Tip of the whole body to his own right. 0 none, 90 lying on his right side.'),
  chest: object('The upper body, measured from the hips.', {
    bend: degrees('Folding forward at the waist. Negative arches back.'),
    side: degrees('Leaning to his right.'),
    twist: degrees('Turning the shoulders to his right.'),
  }),
  head: object('The head, measured from the chest.', {
    nod: degrees('Chin down. Negative looks up.'),
    turn: degrees('Looking to his right.'),
  }),
  leftHand: hand,
  rightHand: hand,
  leftFoot: foot,
  rightFoot: foot,
});

export type Man = Infer<typeof man>;
export type Target = Infer<typeof target>;
