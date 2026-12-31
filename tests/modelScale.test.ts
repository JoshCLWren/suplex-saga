import { describe, expect, it } from 'vitest';
import {
  MODEL_REFERENCE_METRES,
  NATIVE_ATLAS_PX_PER_METRE,
  REFEREE_ATLAS_PX_PER_METRE,
  STAGE_REFERENCE_PX,
  SUPPORT_GROUND_PX,
  SUPPORT_REFERENCE_PX,
  referencePixelsToMetre,
  sharedStageModelScale,
  stagePixelsPerMetre,
  supportAtlasMetre,
  supportSpriteUnit,
} from '../src/scenes/three/modelScale';

describe('one physical model projection in the ring', () => {
  it.each([1, 0.5])('matches support, live pair and referee at atlas resolution factor %s', (sheetScale) => {
    const unit = sharedStageModelScale(240, 190, 410);
    const metre = stagePixelsPerMetre(unit);
    const supportMetre = supportAtlasMetre * sheetScale * supportSpriteUnit(sheetScale) * unit;
    expect(supportMetre).toBeCloseTo(metre, 8);
    expect((metre / NATIVE_ATLAS_PX_PER_METRE) * NATIVE_ATLAS_PX_PER_METRE).toBeCloseTo(metre, 8);
    const refScale = referencePixelsToMetre(unit * STAGE_REFERENCE_PX) / REFEREE_ATLAS_PX_PER_METRE;
    expect(refScale * REFEREE_ATLAS_PX_PER_METRE).toBeCloseTo(metre, 8);
  });

  it('keeps genuine differences between a 1.55m and 2.15m body without changing either mesh or template', () => {
    const unit = sharedStageModelScale(240, 190, 410);
    const metre = stagePixelsPerMetre(unit);
    const actualHeights = [1.55, 2.15];
    const support = actualHeights.map((h) => h * supportAtlasMetre * supportSpriteUnit(1) * unit);
    const live = actualHeights.map((h) => h * NATIVE_ATLAS_PX_PER_METRE * (metre / NATIVE_ATLAS_PX_PER_METRE));
    expect(support[0]).toBeCloseTo(live[0]);
    expect(support[1]).toBeCloseTo(live[1]);
    expect(live[1] / live[0]).toBeCloseTo(2.15 / 1.55);
  });

  it('fits the tallest support projection in common headroom rather than shrinking one wrestler', () => {
    const headroom = 100;
    const unit = sharedStageModelScale(300, 300, headroom);
    const tallest = (SUPPORT_GROUND_PX / SUPPORT_REFERENCE_PX) * MODEL_REFERENCE_METRES;
    expect(tallest * stagePixelsPerMetre(unit)).toBeCloseTo(headroom, 8);
  });
});
