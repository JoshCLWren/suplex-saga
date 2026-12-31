// A conservative classifier for authored endpoints; does not align, smooth or simulate motions.
import { isDeepStrictEqual as same } from 'node:util';
import { boundary } from './contracts';

type Boundary = ReturnType<typeof boundary>;
export function classifyBoundary(a: Boundary, b: Boundary, sharedFrame: boolean) {
  if (!sharedFrame) return 'needs_frame_alignment';
  const anchor = (v: Boundary) => ({
    contacts: v.contacts.map(({ who, part, hold, against }) => ({ who, part, hold, against })),
    props: v.props.map(({ who, hand, item }) => ({ who, hand, item })),
  });
  if (!same(anchor(a), anchor(b))) return 'needs_anchor_review';
  if (
    !['attacker', 'defender'].every((role) => {
      const x = role === 'attacker' ? a.pose.attacker : a.pose.defender,
        y = role === 'attacker' ? b.pose.attacker : b.pose.defender;
      return same(x, y);
    })
  )
    return 'needs_pose_fit';
  // Mean velocity does not establish endpoint tangents even when the numbers agree.
  return 'same_authored_pose_check_motion';
}
