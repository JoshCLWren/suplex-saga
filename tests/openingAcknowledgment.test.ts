import { describe, expect, it } from 'vitest';
import { acknowledgmentFile } from '../src/scenes/battle/openingAcknowledgment';
import { matchSpec } from '../src/data/moveFile/catalogue';

describe('optional opening gestures', () => {
  it.each(['respect', 'decline'] as const)('returns both actors to the same planted base after %s', (choice) => {
    const file = acknowledgmentFile(choice);
    const spec = matchSpec(file);
    const gesture = file.results[0];
    expect(file.status).toBe('draft');
    expect(spec.id).toBe('internal_prematch_acknowledgment');
    expect(file.rules).toMatchObject({ stamina: 0, momentum: 0, power: 0 });
    expect(gesture.impact).toBeNull();
    expect(gesture.heldPose).toBeNull();
    for (const actor of ['attacker', 'defender'] as const) {
      const first = gesture.poses[0][actor];
      expect(gesture.poses.at(-1)?.[actor]).toEqual(first);
      for (const frame of gesture.poses) {
        expect(frame[actor].hips).toEqual(first.hips);
        expect(frame[actor].leftFoot).toEqual(first.leftFoot);
        expect(frame[actor].rightFoot).toEqual(first.rightFoot);
      }
    }
  });

  it('does not bring both hands to the handshake target on a refusal', () => {
    const accept = acknowledgmentFile('respect').results[0].poses[2];
    const decline = acknowledgmentFile('decline').results[0].poses[2];
    expect(accept.attacker.rightHand.target.kind).toBe('space');
    expect(accept.defender.rightHand.target.kind).toBe('space');
    expect(decline.defender.rightHand.target.kind).toBe('relaxed');
  });
});
