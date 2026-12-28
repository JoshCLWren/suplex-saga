import { describe, expect, it } from 'vitest';

import { depthBasedScale, ringDepthScale } from '../src/scenes/battle/wrestlerScale';

describe('depthBasedScale', () => {
  const screenTop = 40;
  const screenBottom = 800;
  const screenHeight = screenBottom - screenTop;

  it('returns 1.0 when wrestler is at or below screen bottom', () => {
    expect(depthBasedScale(screenBottom, screenTop, screenBottom)).toBe(1.0);
    expect(depthBasedScale(screenBottom + 100, screenTop, screenBottom)).toBe(1.0);
  });

  it('returns minScale when wrestler is at or above screen top', () => {
    expect(depthBasedScale(screenTop, screenTop, screenBottom)).toBe(0.75);
    expect(depthBasedScale(screenTop - 100, screenTop, screenBottom)).toBe(0.75);
  });

  it('scales linearly between top and bottom', () => {
    // At halfway point, should be halfway between 1.0 and 0.75
    const halfWay = screenTop + screenHeight / 2;
    expect(depthBasedScale(halfWay, screenTop, screenBottom)).toBeCloseTo(0.875);
  });

  it('respects custom minScale', () => {
    expect(depthBasedScale(screenTop, screenTop, screenBottom, 0.5)).toBe(0.5);
    expect(depthBasedScale(screenTop + screenHeight / 2, screenTop, screenBottom, 0.5)).toBeCloseTo(0.75);
  });

  it('clamps to valid range', () => {
    expect(depthBasedScale(10000, screenTop, screenBottom)).toBe(1.0);
    expect(depthBasedScale(-10000, screenTop, screenBottom)).toBe(0.75);
  });
});

describe('ringDepthScale', () => {
  const screenTop = 40;
  const screenBottom = 800;

  it('uses 0.75 as minimum scale for ring depth', () => {
    expect(ringDepthScale(screenTop, screenTop, screenBottom)).toBe(0.75);
  });

  it('gives full scale at bottom', () => {
    expect(ringDepthScale(screenBottom, screenTop, screenBottom)).toBe(1.0);
  });
});

describe('wrestler size when one man leaves the ring (#508)', () => {
  // Simulating the 844x390 landscape screen where the bug occurs
  const _SCREEN_W = 844;
  const SCREEN_H = 390;
  const TOP_HUD_SAFE_Y = 40;
  // const MAT_BOTTOM = 300; // Approximate from ring geometry

  it('man left in ring should be at least ~75% of normal height', () => {
    // In the bug, when a man is left in the ring, his yPos is set to near the top
    // With RINGSIDE_BOUNDS.mat = 0.478, and bgTop + bgH * 0.478
    // Let's assume bgTop is around 0 and bgH is around 350 for landscape
    // So yPos ≈ 0 + 350 * 0.478 ≈ 167
    const yPosInRing = 167;

    const scale = depthBasedScale(yPosInRing, TOP_HUD_SAFE_Y, SCREEN_H);

    // Scale should be at least 0.75
    expect(scale).toBeGreaterThanOrEqual(0.75);

    // And the visible height would be: baseHeight * scale
    // If base is 121px, then 121 * scale >= 121 * 0.75 = 90.75
    // This is much better than the bug's 60px
    const baseHeight = 121;
    const visibleHeight = baseHeight * scale;
    expect(visibleHeight).toBeGreaterThanOrEqual(90.75);
  });

  it('man on apron (lower on screen) should be closer to full size', () => {
    // A man on the apron would be lower on screen, say yPos = 250
    const yPosOnApron = 250;
    const scale = depthBasedScale(yPosOnApron, TOP_HUD_SAFE_Y, SCREEN_H);

    // Should be closer to 1.0
    expect(scale).toBeGreaterThanOrEqual(0.9);
  });
});
