import { describe, expect, it } from 'vitest';
import { POSE, runFrame, walkFrame } from '../src/systems/paperDoll';
import { mapHand } from '../src/systems/weaponArt';

const BUILDS = ['lean', 'average', 'heavyweight', 'giant'] as const;
const CARRIED = [POSE.IDLE, POSE.HURT, POSE.TAUNT, POSE.WIND_UP, POSE.SWING];

describe('a weapon carried on the map', () => {
  it('has a painted hand to sit in for every frame a man carries it through, on every build', () => {
    const frames = [...CARRIED, ...[0, 1, 2, 3].flatMap((n) => [walkFrame(n), runFrame(n)])];
    for (const build of BUILDS) for (const frame of frames) expect(mapHand(build, frame), `${build} ${frame}`).toBeDefined();
  });

  it('follows the arm as it swings through a step', () => {
    expect(mapHand('average', walkFrame(0))).not.toEqual(mapHand('average', walkFrame(2)));
  });
});
