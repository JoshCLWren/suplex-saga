import { describe, expect, it } from 'vitest';
import { actorBounds, matchActors, runInRoute } from '../src/scenes/three/matchActors';

describe('3D match actor presentation', () => {
  it('brings a run-in from the victim’s side and mirrors the route', () => {
    const player = runInRoute(true);
    const rival = runInRoute(false);
    expect(player.start).toBeLessThan(player.near);
    expect(player.near).toBeLessThan(0);
    expect(rival.start).toBe(-player.start);
    expect(rival.near).toBe(-player.near);
  });

  it('keeps the full role actor bounds in the camera calculation', () => {
    const box = actorBounds(-1.1, -2.82, -0.46);
    expect(box.minX).toBeLessThan(-1.1);
    expect(box.maxX).toBeGreaterThan(-1.1);
    expect(box.minZ).toBeLessThan(-2.82);
    expect(box.maxY).toBeGreaterThan(1);
    expect(box.minY).toBe(-0.46);
  });

  it('leaves non-3D matches alone and exposes only the installed stage actors', () => {
    const actors = { countPin: () => undefined };
    expect(matchActors(undefined)).toBeUndefined();
    expect(matchActors({})).toBeUndefined();
    expect(matchActors({ actors })).toBe(actors);
  });
});
