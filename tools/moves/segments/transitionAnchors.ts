import type { Man, Target } from '../../../src/data/moveFile/body';
import type { Pose } from '../../../src/data/moveFile/move';
import type { Role } from '../../../src/data/moveFile/sample';
import { displacement, feet, hands, limbs, roles, same, spot } from './transitionFrame';
import type { TransitionGeometry, TransitionBlock } from './transitionTypes';
import { boundary } from './contracts';
type Boundary = ReturnType<typeof boundary>;
type Reason = Omit<TransitionBlock, 'kind' | 'exit' | 'entry' | 'disposition'>;
type Continuation = { exitContact: string; entryContact: string; constraint: ReturnType<typeof contactSignature> };
type Limb = (typeof limbs)[number];

const fixed = (t: Target) => t.kind === 'body' || t.kind === 'ring';
const plant = (t: Target) => t.kind === 'space' && t.up <= 0;
const reason = (
  intermediate: Reason['intermediate'],
  code: string,
  description: string,
  role?: Role,
  limb?: Limb
): Reason => ({ intermediate, code, reason: description, role, limb });
function contactSignature(c: Boundary['contacts'][number]) {
  return { who: c.who, part: c.part, against: c.against, hold: c.hold };
}
export function matchingContacts(a: Boundary, b: Boundary): Continuation[] | Reason {
  if (a.props.length || b.props.length)
    return reason(
      'author',
      'prop-boundary',
      'A prop crosses this seam. Author its ownership and orientation explicitly.'
    );
  if (a.contacts.length !== b.contacts.length)
    return reason(
      a.contacts.length > b.contacts.length ? 'release' : 'regrip',
      'contact-count',
      a.contacts.length > b.contacts.length
        ? 'An outgoing declared grip/support/press is not retained. Author release/support transfer.'
        : 'The incoming segment adds a grip/support/press. Author contact acquisition or support transfer.'
    );
  const out: Continuation[] = [];
  for (const c of a.contacts) {
    const matches = b.contacts.filter((d) => same(contactSignature(c), contactSignature(d)));
    if (matches.length !== 1 || out.some((o) => o.entryContact === matches[0]?.id))
      return reason(
        'regrip',
        'contact-change',
        'Declared contact partners, points, force mode or offsets differ, or the mapping is ambiguous.',
        c.who
      );
    out.push({ exitContact: c.id, entryContact: matches[0].id, constraint: structuredClone(contactSignature(c)) });
  }
  return out;
}
function footChange(a: Man, b: Man, who: Role, g: TransitionGeometry): Reason | undefined {
  for (const limb of feet) {
    const x = a[limb],
      y = b[limb],
      p = x.target,
      q = y.target;
    if (plant(p) || plant(q)) {
      if (
        p.kind !== 'space' ||
        q.kind !== 'space' ||
        !plant(p) ||
        !plant(q) ||
        x.touches !== y.touches ||
        x.slides !== 'no' ||
        y.slides !== 'no' ||
        p.from !== q.from ||
        displacement(spot(p, who, g), spot(q, who, g)) > 1e-7
      )
        return reason(
          'step',
          'planted-foot-change',
          'A planted foot would move, lift, roll or slide. Insert an authored step or support transfer.',
          who,
          limb
        );
    }
    if (x.touches !== y.touches || x.slides !== y.slides)
      return reason('step', 'foot-mode', 'Foot contact mode changes at the seam.', who, limb);
  }
}
export function anchorChange(a: Pose, b: Pose, g: TransitionGeometry): Reason | undefined {
  for (const who of roles) {
    const x = a[who],
      y = b[who];
    const foot = footChange(x, y, who, g);
    if (foot) return foot;
    for (const limb of limbs) {
      const p = x[limb].target,
        q = y[limb].target;
      if ((fixed(p) || fixed(q)) && !same(p, q))
        return reason(
          limb.endsWith('Foot') ? 'step' : fixed(p) && !fixed(q) ? 'release' : 'regrip',
          'anchor-target-change',
          'A body/ring anchor would change target or offset. Author the release or regrip explicitly.',
          who,
          limb
        );
      if (p.kind !== q.kind)
        return reason(
          limb.endsWith('Foot') ? 'step' : 'regrip',
          'target-mode-change',
          'The existing poser switches target modes rather than continuously blending them.',
          who,
          limb
        );
      if (p.kind === 'space' && q.kind === 'space' && p.from !== q.from)
        return reason('align', 'anchor-frame', 'A limb changes coordinate frame.', who, limb);
    }
    for (const limb of hands)
      if (x[limb].shape !== y[limb].shape)
        return reason('regrip', 'hand-shape', 'Hand shape changes; use an explicit authored grip/opening.', who, limb);
    const directions: [Man['leftHand']['palm'], Man['leftHand']['palm']][] = [
      [x.leftHand.palm, y.leftHand.palm],
      [x.rightHand.palm, y.rightHand.palm],
      [x.leftHand.elbow, y.leftHand.elbow],
      [x.rightHand.elbow, y.rightHand.elbow],
      [x.leftFoot.knee, y.leftFoot.knee],
      [x.rightFoot.knee, y.rightFoot.knee],
    ];
    for (const [p, q] of directions) {
      if ((p === null) !== (q === null))
        return reason(
          'author',
          'limb-direction-switch',
          'An explicit limb direction switches to/from natural; author its transition.',
          who
        );
      if (p && q && !same(p, q)) {
        const aLength = Math.hypot(p.forward, p.up, p.right),
          bLength = Math.hypot(q.forward, q.up, q.right);
        const cosine = (p.forward * q.forward + p.up * q.up + p.right * q.right) / (aLength * bLength);
        if (!Number.isFinite(cosine) || cosine < 0.5)
          return reason(
            'author',
            'limb-direction-flip',
            'Limb direction changes more than 60° or is undefined; a blend could flip the joint pole.',
            who
          );
      }
    }
  }
}

/** The existing interpolator only knows its explicit channels. New sparse wrist/finger/etc.
 * additions must not be discretely switched at the midpoint by the nearest pose spread. */
export function unsupportedArticulation(a: Pose, b: Pose): Reason | undefined {
  const extras = (value: object, known: readonly string[]) =>
    Object.fromEntries(Object.entries(value).filter(([k]) => !known.includes(k)));
  for (const who of roles) {
    const x = a[who],
      y = b[who],
      known = ['hips', 'facing', 'pitch', 'roll', 'chest', 'head', ...limbs];
    if (
      !same(extras(x, known), extras(y, known)) ||
      [x, y].some(
        (v) =>
          Object.keys(extras(v.chest, ['bend', 'side', 'twist'])).length ||
          Object.keys(extras(v.head, ['nod', 'turn'])).length
      )
    )
      return reason(
        'author',
        'unsupported-articulation',
        'An unhandled body channel cannot be safely interpolated.',
        who
      );
    for (const limb of limbs) {
      const known = limb.endsWith('Hand')
        ? ['shape', 'target', 'palm', 'elbow']
        : ['touches', 'target', 'slides', 'knee'];
      if (!same(extras(x[limb], known), extras(y[limb], known)))
        return reason(
          'author',
          'unsupported-articulation',
          'An unhandled wrist/finger/limb channel changes. Add an explicit blend or intermediate pose.',
          who,
          limb
        );
    }
  }
}
