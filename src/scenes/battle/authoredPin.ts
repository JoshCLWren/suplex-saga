// The native pair owns both bodies during a held roll-up; its shadows track actual
// authored hip positions on the mat, unlike the hidden support sprites.
interface PinUnit {
  homeX: number;
  homeY: number;
  shadow?: { x: number; y: number };
  sprite?: { x: number; y: number };
}
export function authoredPinPlacement<U extends PinUnit>(
  stage: { representsUnit(unit: U): boolean },
  attacker: U,
  target: U,
  rolledUp: boolean
) {
  if (!rolledUp || !stage.representsUnit(attacker) || !stage.representsUnit(target)) return undefined;
  return {
    x: target.shadow?.x ?? target.sprite?.x ?? target.homeX,
    y: target.shadow?.y ?? target.homeY,
    attackerX: attacker.shadow?.x ?? attacker.sprite?.x ?? attacker.homeX,
  };
}

/** Roll-up uses the file's held key only when a real count will follow. */
export function keepsAuthoredPin(
  moveId: string,
  gauntlet: boolean | undefined,
  heldPose: string | null | undefined
): boolean {
  return moveId === 'roll_up' && !gauntlet && Boolean(heldPose);
}
