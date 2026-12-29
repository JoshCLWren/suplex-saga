import type { Target, Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';
import { SIZES } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role } from '../../src/data/moveFile/sample';
import { add, cross, dot, mix, scale, sub, turn, type Vec } from '../../src/data/moveFile/vec';
import { bodyCapsules, REFERENCE_RADII, type ProxyPart } from '../../src/scenes/three/fromFile/capsules';
import { surfaceProfile } from '../../src/scenes/three/fromFile/modelFit';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { partAt, sizeOf } from '../../src/scenes/three/fromFile/parts';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { editMan } from './editorBlend';
import { selectionAt } from './editorEdit';
import type { Gesture } from './editorManipulation';
import { project, type cameraAxes } from './editorView';

type Body = Extract<Target, { kind: 'body' }>;
type Limb = Exclude<Gesture['selected']['handle'], 'hips'>;
type Node = { who: Role; limb: Limb };
type Drop = { who: Role; part: Body['part']; world: Vec; capsule: ProxyPart };
type Axes = ReturnType<typeof cameraAxes>;
export type StickyResult = { move: Move; message: string } | { rejected: string } | undefined;

function isProxy(part: Body['part']): part is ProxyPart {
  return Object.hasOwn(REFERENCE_RADII, part);
}
function dependency(part: Body['part']): Limb | undefined {
  if (part.startsWith('left_') || part.startsWith('right_')) {
    const left = part.startsWith('left_');
    if (/_(shoulder|upper_arm|elbow|forearm|wrist|hand)$/.test(part)) return left ? 'leftHand' : 'rightHand';
    if (/_(thigh|knee|shin|ankle|foot)$/.test(part)) return left ? 'leftFoot' : 'rightFoot';
  }
}
const nodeKey = (node: Node) => node.who + ':' + node.limb;
function cyclic(people: Record<Role, Man>, source: Node, target: Body): boolean {
  const visited = new Set([nodeKey(source)]);
  let who = target.who,
    limb = dependency(target.part);
  while (limb) {
    const key = nodeKey({ who, limb });
    if (visited.has(key)) return true;
    visited.add(key);
    const t = people[who][limb].target;
    if (t.kind !== 'body') return false;
    who = t.who;
    limb = dependency(t.part);
  }
  return false;
}

/** Invert the exact named-part basis used by partAt, including limb bind frames and model scale.
 * Torso targets also have the measured-surface origin correction applied by surfaceAt. */
export function offsetAt(man: Skeleton, part: Body['part'], world: Vec, cap: ProxyPart): Body['offset'] {
  const origin = partAt(man, part, [0, 0, 0]),
    delta = sub(world, origin);
  const component = (axis: Vec) => {
    const v = sub(partAt(man, part, axis), origin);
    return dot(delta, v) / dot(v, v);
  };
  const side = part === 'chest' || part === 'belly' ? 1 : part === 'upper_back' || part === 'lower_back' ? -1 : 0;
  const radius = surfaceProfile(man)[cap];
  // Fallback radius must agree with the same bodyCapsules calculation used to pick.
  const r = radius ?? bodyCapsules('attacker', man).find((c) => c.part === cap)?.radius ?? 0;
  return {
    forward: component([1, 0, 0]) - side * (r / sizeOf(man) - 0.12),
    up: component([0, 1, 0]),
    right: component([0, 0, 1]),
  };
}
/** Pick an actual capsule silhouette (no touch margin). Maximize the visible point's depth along
 * the ray, not just the axis projection. A dragged limb can't occlude its own drop target. */
export function dropTarget(
  men: Men,
  source: Node,
  axes: Axes,
  w: number,
  h: number,
  x: number,
  y: number
): Drop | undefined {
  if (x < 0 || y < 0 || x > w || y > h) return;
  const front = cross(axes.right, axes.up),
    pixels = h / (2 * axes.half);
  let best: { drop: Drop; depth: number } | undefined;
  for (const who of ['attacker', 'defender'] as const) {
    const man = men[who];
    for (const c of bodyCapsules(who, man, surfaceProfile(man))) {
      if (!isProxy(c.part)) continue;
      if (who === source.who && dependency(c.part) === source.limb) continue;
      const [ax, ay] = project(c.start, axes, w, h),
        [bx, by] = project(c.end, axes, w, h);
      const dx = bx - ax,
        dy = by - ay,
        r = c.radius * pixels,
        den = dx * dx + dy * dy;
      const t = den ? ((x - ax) * dx + (y - ay) * dy) / den : 0;
      const nearest = Math.hypot(x - ax - dx * Math.max(0, Math.min(1, t)), y - ay - dy * Math.max(0, Math.min(1, t)));
      if (nearest > r) continue;
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      const span = den ? Math.sqrt(Math.max(0, r * r - d * d) / den) : 1;
      let lo = den ? Math.max(0, t - span) : 0,
        hi = den ? Math.min(1, t + span) : 1;
      const hit = (k: number) => {
        const point = mix(c.start, c.end, k),
          rx = (x - ax - dx * k) / pixels,
          uy = (ay + dy * k - y) / pixels;
        const z = Math.sqrt(Math.max(0, c.radius * c.radius - rx * rx - uy * uy));
        return add(point, add(scale(axes.right, rx), add(scale(axes.up, uy), scale(front, z))));
      };
      for (let i = 0; i < 20; i++) {
        const a = lo + (hi - lo) / 3,
          b = hi - (hi - lo) / 3;
        if (dot(hit(a), front) < dot(hit(b), front)) lo = a;
        else hi = b;
      }
      const world = hit((lo + hi) / 2),
        depth = dot(world, front);
      if (best && best.depth >= depth) continue;
      // Backward-facing torso contact gets the anatomical back name, not a large negative offset.
      let part: Body['part'] = c.part;
      if (c.part === 'chest' || c.part === 'belly') {
        const bone = c.part === 'chest' ? 'spine_03' : 'spine_01';
        if (dot(front, turn(man.turned(bone), [1, 0, 0])) < 0) part = c.part === 'chest' ? 'upper_back' : 'lower_back';
      }
      best = { drop: { who, part, world, capsule: c.part }, depth };
    }
  }
  return best?.drop;
}

export function describeTarget(target: Target): string {
  if (target.kind === 'body') return 'holds ' + target.who + ' ' + target.part.replaceAll('_', ' ');
  if (target.kind === 'ring') return 'holds ' + target.part.replaceAll('_', ' ');
  return target.kind === 'space' ? 'free point' : 'relaxed';
}

/** Attach only the deliberately moved endpoint at the edited step, never implicitly change
 * the other endpoints, adjacent keys or a contact/impact interval. */
export function stickyDrop(
  gesture: Gesture,
  men: Men,
  axes: Axes,
  w: number,
  h: number,
  x: number,
  y: number,
  dx: number,
  dy: number
): StickyResult {
  const { selected, original } = gesture;
  if (gesture.operation.kind !== 'point' || selected.handle === 'hips' || Math.hypot(dx, dy) < 3) return;
  const source = { who: selected.who, limb: selected.handle };
  const hit = dropTarget(men, source, axes, w, h, x, y);
  if (!hit) return;
  const target: Body = {
    kind: 'body',
    who: hit.who,
    part: hit.part,
    offset: offsetAt(men[hit.who], hit.part, hit.world, hit.capsule),
  };
  const { result, pose } = selectionAt(original, selected);
  for (const a of SIZES)
    for (const d of SIZES) {
      if (selected.pairingOnly && (a !== selected.sizes[0] || d !== selected.sizes[1])) continue;
      // A global edit shadowed by an override doesn't change that pairing.
      if (
        !selected.pairingOnly &&
        original.sizeOverrides.some(
          (o) =>
            o.result === result.id &&
            o.pose === pose.id &&
            o.who === selected.who &&
            o.attackerSize === a &&
            o.defenderSize === d
        )
      )
        continue;
      const people = {
        attacker: manFor(original, result, pose, 'attacker', a, d),
        defender: manFor(original, result, pose, 'defender', a, d),
      };
      if (cyclic(people, source, target))
        return {
          rejected:
            'Cannot attach to ' +
            target.who +
            ' ' +
            target.part.replaceAll('_', ' ') +
            ': those limbs would depend on each other.',
        };
    }
  const move = editMan(original, selected, { before: 0, after: 0 }, (man) => {
    const limb = man[source.limb];
    limb.target = target;
    if ('shape' in limb) limb.shape = 'grip';
  });
  return { move, message: source.who + ' ' + source.limb + ' ' + describeTarget(target) };
}

// Only the original pane's geometry and the captured pointer coordinates are needed.
type DropFrame = Pick<import('./editorViewport').ViewFrame, 'axes' | 'width' | 'height'> & {
  pane: { element: { getBoundingClientRect(): Pick<DOMRect, 'left' | 'top'> } };
};
type DropPoint = Pick<PointerEvent, 'clientX' | 'clientY'>;

/** Pointer capture belongs to the original pane; dropping in the gutter or other pane does not snap. */
export function pointerDrop(drag: import('./editorGesture').ActiveDrag, men: Men, frame: DropFrame, point: DropPoint) {
  const rect = frame.pane.element.getBoundingClientRect();
  return stickyDrop(
    drag.gesture,
    men,
    frame.axes,
    frame.width,
    frame.height,
    point.clientX - rect.left,
    point.clientY - rect.top,
    point.clientX - drag.x,
    point.clientY - drag.y
  );
}

/** Resolve a preview and optional attachment as one undoable transaction. */
export function finishBodyDrag(
  drag: import('./editorGesture').ActiveDrag,
  preview: Move | undefined,
  cancel: boolean,
  point?: DropPoint,
  men?: Men,
  frame?: DropFrame
) {
  let message: string | undefined;
  if (!cancel && point && men && frame && preview && preview !== drag.before && preview !== drag.gesture.original) {
    const landed = pointerDrop(drag, men, frame, point);
    if (landed && 'rejected' in landed) {
      cancel = true;
      message = landed.rejected;
    } else if (landed) {
      preview = landed.move;
      message = landed.message;
    }
  }
  const committed = !cancel && preview && preview !== drag.before && preview !== drag.gesture.original;
  return {
    move: committed && preview ? preview : drag.before,
    committed: Boolean(committed),
    inserted: drag.before !== drag.gesture.original,
    selected: drag.gesture.selected.pose,
    message,
  };
}
