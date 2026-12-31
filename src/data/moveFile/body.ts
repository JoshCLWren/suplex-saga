/** One man in one pose. Each object here is a row, or columns of a row, in a future database. */
import { type Infer, nullable, number, object, oneOf, optional, union } from './schema';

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
  'left_hand',
  'right_hand',
  'left_foot',
  'right_foot',
] as const;

const metres = (description: string) => number(description, { min: -8, max: 8 });
const degrees = (description: string) => number(description, { min: -1080, max: 1080 });
const axes = (forward: string, up: string, right: string) => ({
  forward: metres(forward),
  up: metres(up),
  right: metres(right),
});

const origin = oneOf(
  'What the numbers are measured from. start: the middle of the start mark. corner: the post of the turnbuckle in use.',
  ['start', 'corner']
);
const spot = axes(
  'Metres along the line from attacker to defender at the start. Negative: back towards the attacker.',
  'Metres above the mat.',
  "Metres to the attacker's right at the start. Negative is left."
);
export const point = object('A place in the ring.', { from: origin, ...spot });

export const direction = object(
  "A direction, in the man's own chest directions. Only the direction matters, not the length.",
  axes('His front.', 'Towards his head.', 'His right.')
);
export const bodyOffset = object(
  "A shift from the middle of a body part, in that part's own directions, in metres.",
  axes('Out of its front.', 'Towards the head end of the part.', "To that man's right.")
);
export const ringOffset = object('A shift from a ring part, in ring directions, in metres.', {
  forward: metres('Along forward.'),
  up: metres('Up.'),
  right: metres('Along right.'),
});

export const RING_PARTS = [
  'near_top_rope',
  'near_middle_rope',
  'far_top_rope',
  'far_middle_rope',
  'left_top_rope',
  'left_middle_rope',
  'right_top_rope',
  'right_middle_rope',
  'corner_post',
  'top_turnbuckle',
  'apron',
] as const;

export const bodyPlace = {
  kind: oneOf('A body part.', ['body']),
  who: role,
  part: oneOf('The part.', BODY_POINTS),
  offset: bodyOffset,
};
export const ringPlace = {
  kind: oneOf('Part of the ring. Near is behind the attacker, far is behind the defender.', ['ring']),
  part: oneOf('Which part.', RING_PARTS),
  offset: ringOffset,
};

export const target = union('What a hand or foot goes to.', [
  object('Follows the body: hangs or stands naturally, also when the man is tipped or upside down.', {
    kind: oneOf('Natural position.', ['relaxed']),
  }),
  object('A fixed place in the ring. A foot with up 0 stands on the mat.', {
    kind: oneOf('A place.', ['space']),
    from: origin,
    ...spot,
  }),
  object('Holding or touching part of a man. It follows him, whatever his size.', bodyPlace),
  object('Holding or standing on the ring.', ringPlace),
]);

const articulation = object('Optional wrist angles and finger curl. Omit for original posing.', {
  flexion: number('Degrees toward the palm; negative extends the wrist.', { min: -75, max: 75 }),
  deviation: number('Degrees toward the thumb; negative toward the little finger.', { min: -30, max: 20 }),
  curl: optional(number('Finger curl: 0 open to 1 fist; omit for the named hand shape.', { min: 0, max: 1 })),
});

const hand = object('A hand.', {
  articulation: optional(articulation),
  shape: oneOf('How the fingers are.', ['open', 'fist', 'grip']),
  target,
  palm: nullable(
    object('Which way the palm faces. null: natural.', axes('His front.', 'Towards his head.', 'His right.'))
  ),
  elbow: nullable(direction),
});
const foot = object('A foot.', {
  target,
  touches: oneOf('Which part of the foot meets the target.', ['sole', 'toes', 'heel', 'instep']),
  slides: oneOf('yes: it is dragged along the mat on the way to this pose, on purpose.', ['no', 'yes']),
  knee: nullable(
    object(
      "Which way the knee points, in the man's own hip directions. Only the direction matters.",
      axes('His front.', 'Towards his head.', 'His right.')
    )
  ),
});

export const manFields = {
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
};

export const man = object('One man in one pose. Every field is always stated.', manFields);

export type Man = Infer<typeof man>;
export type Target = Infer<typeof target>;
