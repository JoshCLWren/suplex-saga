import type { Result } from '../../data/moveFile/move';
import type { filePlayback } from '../three/fromFile/matchPlayback';
import { POSE } from '../../systems/paperDoll';

interface EndingSprite {
  setAngle(angle: number): unknown;
  setFrame(frame: number): unknown;
}

interface EndingUnit {
  lieFace: 'up' | 'down' | 'side';
  sprite?: EndingSprite;
}

const endings: Record<Result['attackerEnds'], number> = {
  standing: POSE.IDLE,
  turned_away: POSE.IDLE,
  down: POSE.FLAT,
  on_top_rope: POSE.OVERHEAD,
};

/** The last authored frame hands off to the matching standing/lying pose for both wrestlers. */
export function restoreFileEnds(
  result: Pick<ReturnType<typeof filePlayback>, 'attackerEnds' | 'defenderEnds' | 'lieFaces'>,
  attacker: EndingUnit,
  defender: EndingUnit
): void {
  const faces = result.lieFaces();
  const restore = (unit: EndingUnit, end: Result['attackerEnds'], face: EndingUnit['lieFace']) => {
    if (end === 'down') unit.lieFace = face;
    unit.sprite?.setAngle(0);
    unit.sprite?.setFrame(
      end === 'down' && face === 'down'
        ? POSE.FACE_DOWN
        : end === 'down' && face === 'side'
          ? POSE.SIDE_DOWN
          : endings[end]
    );
  };
  restore(attacker, result.attackerEnds, faces.attacker);
  restore(defender, result.defenderEnds, faces.defender);
}
